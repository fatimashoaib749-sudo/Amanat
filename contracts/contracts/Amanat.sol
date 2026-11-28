// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Checkpoints} from "@openzeppelin/contracts/utils/structs/Checkpoints.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";

/**
 * @title Amanat (امانت) charity escrow
 * @notice Holds donations for charity campaigns and pays each milestone's fixed
 *         destination (shop, hospital, supplier) directly, only after proof has been
 *         submitted and donors have had time to object.
 *
 * Rules implemented (see docs/BACKEND_PLAN.md for the owner-approved decisions):
 * - F1  The contract holds all donations; releases go straight to milestone destinations.
 * - F2  A milestone freezes when weighted freeze votes reach the threshold (30%) of the
 *       campaign's total donations, both snapshotted when the proof is submitted.
 * - F3  Only donors who gave before the proof was submitted may vote on it.
 * - F4  Each campaign's objection window is at least the deployment minimum.
 * - F5  Donations past the goal are rejected (Q5); a milestone is released once enough
 *       funds are locked; a missed goal at the funding deadline makes the campaign refundable.
 * - F6  Donors claim their own refund: contribution ÷ total donated × refund pool.
 * - F7  Anyone may deposit recovered funds into a refundable or completed campaign (Q4).
 * - G1  The admin approves/suspends organisations and can pause donations. Nothing else:
 *       no rule changes, no freeze overrides, no access to funds.
 * - G2  Rules are fixed per deployment (constructor) and copied into each campaign.
 * - G3  A milestone frozen once may receive new proof once; frozen twice (Q1) makes the
 *       campaign refundable automatically (Q2).
 * - G4  An organisation may cancel before anything is released.
 * - G5  Suspension stops new donations; with Q6 it also pauses proofs and releases.
 * - G6  Destinations are fixed at creation and may not be the organisation itself (Q8).
 * - G7  Not upgradeable.
 * - Q3  A completion deadline: unreleased funds become refundable after it.
 * - Q7  The admin role moves only by two-step transfer and cannot be renounced.
 * - R1  Proof is accepted only once the milestone's amount is locked, so the donors
 *       paying for it are always in the voting snapshot.
 */
contract Amanat is Ownable2Step, Pausable, ReentrancyGuard {
    using Checkpoints for Checkpoints.Trace208;

    // ─── Safety limits (implementation choices, not financial rules) ───────────────
    uint256 public constant MAX_MILESTONES = 20;
    uint256 public constant MAX_OBJECTION_WINDOW = 365 days;
    uint256 public constant MAX_DEADLINE_AHEAD = 730 days;
    uint256 public constant MAX_NAME_BYTES = 100;
    uint256 public constant MAX_URI_BYTES = 200;
    /// Gas forwarded when paying a destination. If the payment fails, the amount is
    /// credited to the destination instead, so a broken wallet can't block a campaign.
    uint256 public constant PAYMENT_GAS = 100_000;
    uint256 private constant BPS = 10_000;

    // ─── Rules fixed at deployment (G2) ─────────────────────────────────────────────
    uint64 public immutable minObjectionWindow;
    uint16 public immutable freezeThresholdBps;

    // ─── Types ──────────────────────────────────────────────────────────────────────
    enum OrgStatus { None, Pending, Approved, Suspended }
    enum CampaignStatus { Active, Completed, Refundable }
    enum RefundReason { None, Cancelled, SecondFreeze, GoalNotMet, CompletionDeadlinePassed }
    enum MilestoneState { Pending, ProofSubmitted, Frozen, Released }

    struct Organisation {
        OrgStatus status;
        string name;
        string metadataURI;
    }

    struct Campaign {
        address org;
        uint64 fundingDeadline;
        uint64 completionDeadline;
        uint64 objectionWindow;
        uint16 freezeThresholdBps;
        uint8 milestoneCount;
        uint8 nextMilestone; // milestones are released strictly in order
        CampaignStatus status;
        RefundReason refundReason;
        uint256 goal; // always the sum of milestone amounts
        uint256 totalDonated;
        uint256 released; // paid or credited to destinations
        uint256 refundPool; // locked balance when it became refundable, plus recoveries
        uint256 refundClaimed;
        bytes32 metadataHash; // fingerprint of the off-chain campaign description
    }

    struct Milestone {
        uint256 amount;
        address destination;
        MilestoneState state;
        uint8 freezeCount;
        uint32 round; // increases with each proof submission
        uint48 snapshotBlock; // the block before the proof (F3)
        uint64 proofSubmittedAt;
        bytes32 proofHash;
        uint256 snapshotTotal; // campaign donations at the snapshot (F2)
        uint256 freezeVotes;
    }

    struct CampaignParams {
        uint64 fundingDeadline;
        uint64 completionDeadline;
        uint64 objectionWindow;
        bytes32 metadataHash;
        uint256[] amounts;
        address[] destinations;
    }

    // ─── Storage ────────────────────────────────────────────────────────────────────
    mapping(address => Organisation) private _orgs;
    uint256 public campaignCount;
    mapping(uint256 => Campaign) private _campaigns;
    mapping(uint256 => mapping(uint256 => Milestone)) private _milestones;
    mapping(uint256 => Checkpoints.Trace208) private _totalHistory;
    mapping(uint256 => mapping(address => Checkpoints.Trace208)) private _donorHistory;
    mapping(uint256 => mapping(uint256 => mapping(uint32 => mapping(address => bool)))) private _voted;
    mapping(uint256 => mapping(address => uint256)) private _refunded;
    /// Payments a destination could not receive directly, waiting for it to withdraw.
    mapping(address => uint256) public creditOf;
    uint256 public totalCredits;

    // ─── Events ─────────────────────────────────────────────────────────────────────
    event OrgRegistered(address indexed org, string name, string metadataURI);
    event OrgApproved(address indexed org);
    event OrgSuspended(address indexed org);
    event CampaignCreated(
        uint256 indexed campaignId,
        address indexed org,
        uint256 goal,
        uint64 fundingDeadline,
        uint64 completionDeadline,
        uint64 objectionWindow,
        uint16 freezeThresholdBps,
        bytes32 metadataHash
    );
    event MilestoneDefined(uint256 indexed campaignId, uint256 indexed milestone, uint256 amount, address indexed destination);
    event Donated(uint256 indexed campaignId, address indexed donor, uint256 amount, uint256 totalDonated);
    event ProofSubmitted(
        uint256 indexed campaignId,
        uint256 indexed milestone,
        uint32 round,
        bytes32 proofHash,
        uint256 snapshotTotal,
        uint64 objectionEndsAt
    );
    event VoteCast(
        uint256 indexed campaignId,
        uint256 indexed milestone,
        uint32 round,
        address indexed voter,
        uint256 weight,
        uint256 freezeVotes
    );
    event MilestoneFrozen(uint256 indexed campaignId, uint256 indexed milestone, uint8 freezeCount);
    event MilestoneReleased(
        uint256 indexed campaignId,
        uint256 indexed milestone,
        address indexed destination,
        uint256 amount,
        bool paidDirectly
    );
    event CampaignCompleted(uint256 indexed campaignId);
    event CampaignCancelled(uint256 indexed campaignId);
    event CampaignRefundable(uint256 indexed campaignId, RefundReason reason, uint256 refundPool);
    event RecoveryDeposited(uint256 indexed campaignId, address indexed from, uint256 amount);
    event Refunded(uint256 indexed campaignId, address indexed donor, uint256 amount);
    event CreditWithdrawn(address indexed destination, uint256 amount);

    // ─── Errors ─────────────────────────────────────────────────────────────────────
    error InvalidRules();
    error RenounceDisabled();
    error AlreadyRegistered();
    error InvalidName();
    error InvalidMetadataURI();
    error InvalidOrgStatus(OrgStatus current);
    error OrganisationNotApproved();
    error InvalidMilestoneCount();
    error InvalidMilestoneAmount(uint256 index);
    error InvalidDestination(uint256 index);
    error InvalidObjectionWindow();
    error InvalidDeadlines();
    error UnknownCampaign();
    error NotCampaignOrganisation();
    error CampaignNotActive();
    error FundingClosed();
    error ZeroDonation();
    error ExceedsGoal(uint256 remaining);
    error InvalidProof();
    error MilestoneNotAwaitingProof();
    error NoProofPending();
    error ObjectionWindowClosed();
    error ObjectionWindowOpen(uint64 endsAt);
    error NotEligibleToVote();
    error AlreadyVoted();
    error InsufficientLockedFunds(uint256 locked, uint256 needed);
    error FundsAlreadyReleased();
    error NotRefundable();
    error NothingToClaim();
    error RecoveryNotAccepted();
    error ZeroDeposit();
    error TransferFailed();

    // ─── Setup ──────────────────────────────────────────────────────────────────────
    /**
     * @param admin               The admin wallet (G1). Can approve/suspend organisations and pause donations.
     * @param minObjectionWindow_ Minimum objection window in seconds: 172800 (48 h) in production, 120 in the demo.
     * @param freezeThresholdBps_ Freeze threshold in basis points: 3000 = 30%.
     */
    constructor(address admin, uint64 minObjectionWindow_, uint16 freezeThresholdBps_) Ownable(admin) {
        if (minObjectionWindow_ == 0 || minObjectionWindow_ > MAX_OBJECTION_WINDOW) revert InvalidRules();
        if (freezeThresholdBps_ == 0 || freezeThresholdBps_ > BPS) revert InvalidRules();
        minObjectionWindow = minObjectionWindow_;
        freezeThresholdBps = freezeThresholdBps_;
    }

    /// Q7: the admin role can only be handed over (two-step), never abandoned.
    function renounceOwnership() public view override onlyOwner {
        revert RenounceDisabled();
    }

    // ─── Admin powers (G1) ──────────────────────────────────────────────────────────
    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function approveOrg(address org) external onlyOwner {
        Organisation storage o = _orgs[org];
        if (o.status != OrgStatus.Pending && o.status != OrgStatus.Suspended) revert InvalidOrgStatus(o.status);
        o.status = OrgStatus.Approved;
        emit OrgApproved(org);
    }

    function suspendOrg(address org) external onlyOwner {
        Organisation storage o = _orgs[org];
        if (o.status != OrgStatus.Approved) revert InvalidOrgStatus(o.status);
        o.status = OrgStatus.Suspended;
        emit OrgSuspended(org);
    }

    // ─── Organisations ──────────────────────────────────────────────────────────────
    /// An organisation registers its own wallet. It can't create campaigns until approved.
    function registerOrg(string calldata name, string calldata metadataURI) external {
        Organisation storage o = _orgs[msg.sender];
        if (o.status != OrgStatus.None) revert AlreadyRegistered();
        if (bytes(name).length == 0 || bytes(name).length > MAX_NAME_BYTES) revert InvalidName();
        if (bytes(metadataURI).length > MAX_URI_BYTES) revert InvalidMetadataURI();
        o.status = OrgStatus.Pending;
        o.name = name;
        o.metadataURI = metadataURI;
        emit OrgRegistered(msg.sender, name, metadataURI);
    }

    // ─── Campaigns ──────────────────────────────────────────────────────────────────
    function createCampaign(CampaignParams calldata p) external returns (uint256 campaignId) {
        if (_orgs[msg.sender].status != OrgStatus.Approved) revert OrganisationNotApproved();

        uint256 count = p.amounts.length;
        if (count == 0 || count > MAX_MILESTONES || count != p.destinations.length) revert InvalidMilestoneCount();
        if (p.objectionWindow < minObjectionWindow || p.objectionWindow > MAX_OBJECTION_WINDOW) {
            revert InvalidObjectionWindow();
        }
        if (
            p.fundingDeadline <= block.timestamp || p.completionDeadline < p.fundingDeadline
                || p.completionDeadline > block.timestamp + MAX_DEADLINE_AHEAD
        ) revert InvalidDeadlines();

        campaignId = ++campaignCount;
        uint256 goal;
        for (uint256 i; i < count; ++i) {
            uint256 amount = p.amounts[i];
            address dest = p.destinations[i];
            if (amount == 0) revert InvalidMilestoneAmount(i);
            if (dest == address(0) || dest == msg.sender || dest == address(this)) revert InvalidDestination(i);
            goal += amount;
            Milestone storage m = _milestones[campaignId][i];
            m.amount = amount;
            m.destination = dest;
            emit MilestoneDefined(campaignId, i, amount, dest);
        }

        Campaign storage c = _campaigns[campaignId];
        c.org = msg.sender;
        c.fundingDeadline = p.fundingDeadline;
        c.completionDeadline = p.completionDeadline;
        c.objectionWindow = p.objectionWindow;
        c.freezeThresholdBps = freezeThresholdBps;
        c.milestoneCount = uint8(count);
        c.goal = goal;
        c.metadataHash = p.metadataHash;

        emit CampaignCreated(
            campaignId,
            msg.sender,
            goal,
            p.fundingDeadline,
            p.completionDeadline,
            p.objectionWindow,
            freezeThresholdBps,
            p.metadataHash
        );
    }

    /// G4: the organisation may cancel only while nothing has been released.
    function cancelCampaign(uint256 campaignId) external {
        Campaign storage c = _campaign(campaignId);
        if (msg.sender != c.org) revert NotCampaignOrganisation();
        if (!_isActive(c)) revert CampaignNotActive();
        if (c.released != 0) revert FundsAlreadyReleased();
        emit CampaignCancelled(campaignId);
        _makeRefundable(campaignId, c, RefundReason.Cancelled);
    }

    /// Applies any deadline that has passed (F5c, Q3). Anyone may call it.
    function checkDeadlines(uint256 campaignId) external returns (CampaignStatus) {
        Campaign storage c = _campaign(campaignId);
        _applyDeadlines(campaignId, c);
        return c.status;
    }

    // ─── Donating ───────────────────────────────────────────────────────────────────
    function donate(uint256 campaignId) external payable whenNotPaused {
        Campaign storage c = _campaign(campaignId);
        if (c.status != CampaignStatus.Active) revert CampaignNotActive();
        if (_orgs[c.org].status != OrgStatus.Approved) revert OrganisationNotApproved(); // G5
        if (block.timestamp > c.fundingDeadline) revert FundingClosed();
        if (msg.value == 0) revert ZeroDonation();
        uint256 remaining = c.goal - c.totalDonated;
        if (msg.value > remaining) revert ExceedsGoal(remaining); // F5a, Q5

        c.totalDonated += msg.value;
        uint48 blockKey = SafeCast.toUint48(block.number);
        Checkpoints.Trace208 storage mine = _donorHistory[campaignId][msg.sender];
        mine.push(blockKey, SafeCast.toUint208(uint256(mine.latest()) + msg.value));
        _totalHistory[campaignId].push(blockKey, SafeCast.toUint208(c.totalDonated));

        emit Donated(campaignId, msg.sender, msg.value, c.totalDonated);
    }

    // ─── Proof, objections and release ──────────────────────────────────────────────
    /// The organisation submits the fingerprint of its evidence for the next milestone.
    function submitProof(uint256 campaignId, bytes32 proofHash) external {
        Campaign storage c = _campaign(campaignId);
        if (msg.sender != c.org) revert NotCampaignOrganisation();
        if (_orgs[c.org].status != OrgStatus.Approved) revert OrganisationNotApproved(); // Q6
        if (!_isActive(c)) revert CampaignNotActive();
        if (proofHash == bytes32(0)) revert InvalidProof();

        uint256 index = c.nextMilestone;
        Milestone storage m = _milestones[campaignId][index];
        // A fresh milestone, or one frozen once (G3). A second freeze ends the campaign.
        if (m.state != MilestoneState.Pending && m.state != MilestoneState.Frozen) revert MilestoneNotAwaitingProof();
        // R1: the money that would pay for this milestone must already be locked, so the
        // donors who provided it are in the snapshot and can object.
        uint256 locked = c.totalDonated - c.released;
        if (locked < m.amount) revert InsufficientLockedFunds(locked, m.amount);

        uint48 snapshot = SafeCast.toUint48(block.number - 1);
        m.state = MilestoneState.ProofSubmitted;
        m.round += 1;
        m.proofHash = proofHash;
        m.proofSubmittedAt = uint64(block.timestamp);
        m.snapshotBlock = snapshot;
        m.snapshotTotal = _totalHistory[campaignId].upperLookupRecent(snapshot);
        m.freezeVotes = 0;

        emit ProofSubmitted(campaignId, index, m.round, proofHash, m.snapshotTotal, uint64(block.timestamp) + c.objectionWindow);
    }

    /// A donor who gave before the proof objects to it, with weight equal to what they had given.
    function voteToFreeze(uint256 campaignId) external {
        Campaign storage c = _campaign(campaignId);
        if (!_isActive(c)) revert CampaignNotActive();
        uint256 index = c.nextMilestone;
        Milestone storage m = _milestones[campaignId][index];
        if (m.state != MilestoneState.ProofSubmitted) revert NoProofPending();
        if (block.timestamp >= uint256(m.proofSubmittedAt) + c.objectionWindow) revert ObjectionWindowClosed();

        uint256 weight = _donorHistory[campaignId][msg.sender].upperLookupRecent(m.snapshotBlock);
        if (weight == 0) revert NotEligibleToVote(); // F3
        mapping(address => bool) storage voted = _voted[campaignId][index][m.round];
        if (voted[msg.sender]) revert AlreadyVoted();

        voted[msg.sender] = true;
        m.freezeVotes += weight;
        emit VoteCast(campaignId, index, m.round, msg.sender, weight, m.freezeVotes);

        // F2: frozen as soon as votes reach the threshold of the snapshotted total.
        if (m.freezeVotes * BPS >= uint256(c.freezeThresholdBps) * m.snapshotTotal) {
            m.state = MilestoneState.Frozen;
            m.freezeCount += 1;
            emit MilestoneFrozen(campaignId, index, m.freezeCount);
            if (m.freezeCount >= 2) _makeRefundable(campaignId, c, RefundReason.SecondFreeze); // Q1, Q2
        }
    }

    /// After the objection window, anyone may trigger payment to the milestone's fixed destination.
    function releaseMilestone(uint256 campaignId) external nonReentrant {
        Campaign storage c = _campaign(campaignId);
        if (!_isActive(c)) revert CampaignNotActive();
        if (_orgs[c.org].status != OrgStatus.Approved) revert OrganisationNotApproved(); // Q6
        uint256 index = c.nextMilestone;
        Milestone storage m = _milestones[campaignId][index];
        if (m.state != MilestoneState.ProofSubmitted) revert NoProofPending();
        uint64 endsAt = m.proofSubmittedAt + c.objectionWindow;
        if (block.timestamp < endsAt) revert ObjectionWindowOpen(endsAt);
        // F5b. Always true after R1 (proof needs the funds locked), kept as a second guard.
        uint256 locked = c.totalDonated - c.released;
        if (locked < m.amount) revert InsufficientLockedFunds(locked, m.amount);

        // Effects before the transfer.
        m.state = MilestoneState.Released;
        c.released += m.amount;
        c.nextMilestone += 1;
        bool completed = c.nextMilestone == c.milestoneCount;
        if (completed) c.status = CampaignStatus.Completed;

        bool paid = _send(m.destination, m.amount, PAYMENT_GAS);
        if (!paid) {
            creditOf[m.destination] += m.amount;
            totalCredits += m.amount;
        }
        emit MilestoneReleased(campaignId, index, m.destination, m.amount, paid);
        if (completed) emit CampaignCompleted(campaignId);
    }

    /// A destination whose direct payment failed collects it here.
    function withdrawCredit() external nonReentrant {
        uint256 amount = creditOf[msg.sender];
        if (amount == 0) revert NothingToClaim();
        creditOf[msg.sender] = 0;
        totalCredits -= amount;
        if (!_send(msg.sender, amount, gasleft())) revert TransferFailed();
        emit CreditWithdrawn(msg.sender, amount);
    }

    // ─── Refunds and recoveries ─────────────────────────────────────────────────────
    /// F6: a donor claims their share of the refund pool. Can be called again after recoveries.
    function claimRefund(uint256 campaignId) external nonReentrant {
        Campaign storage c = _campaign(campaignId);
        _applyDeadlines(campaignId, c);
        if (c.status == CampaignStatus.Active) revert NotRefundable();

        uint256 amount = _claimable(campaignId, c, msg.sender, c.refundPool);
        if (amount == 0) revert NothingToClaim();
        _refunded[campaignId][msg.sender] += amount;
        c.refundClaimed += amount;
        if (!_send(msg.sender, amount, gasleft())) revert TransferFailed();
        emit Refunded(campaignId, msg.sender, amount);
    }

    /// F7, Q4: anyone may return recovered money to a refundable or completed campaign.
    function depositRecovery(uint256 campaignId) external payable {
        Campaign storage c = _campaign(campaignId);
        if (msg.value == 0) revert ZeroDeposit();
        _applyDeadlines(campaignId, c);
        if (c.status == CampaignStatus.Active || c.totalDonated == 0) revert RecoveryNotAccepted();
        c.refundPool += msg.value;
        emit RecoveryDeposited(campaignId, msg.sender, msg.value);
    }

    // ─── Read functions ─────────────────────────────────────────────────────────────
    function getOrganisation(address org) external view returns (Organisation memory) {
        return _orgs[org];
    }

    function getCampaign(uint256 campaignId) external view returns (Campaign memory) {
        return _campaign(campaignId);
    }

    function getMilestone(uint256 campaignId, uint256 index) external view returns (Milestone memory) {
        Campaign storage c = _campaign(campaignId);
        if (index >= c.milestoneCount) revert InvalidMilestoneCount();
        return _milestones[campaignId][index];
    }

    /// The campaign's status with any passed deadline taken into account, even before
    /// someone has called checkDeadlines().
    function effectiveStatus(uint256 campaignId) public view returns (CampaignStatus status, RefundReason reason) {
        Campaign storage c = _campaign(campaignId);
        if (c.status != CampaignStatus.Active) return (c.status, c.refundReason);
        RefundReason due = _dueDeadline(c);
        if (due != RefundReason.None) return (CampaignStatus.Refundable, due);
        return (CampaignStatus.Active, RefundReason.None);
    }

    /// Money still locked for milestones. Zero once the campaign is no longer active.
    function lockedBalance(uint256 campaignId) external view returns (uint256) {
        Campaign storage c = _campaign(campaignId);
        return _isActive(c) ? c.totalDonated - c.released : 0;
    }

    function contributionOf(uint256 campaignId, address donor) external view returns (uint256) {
        return _donorHistory[campaignId][donor].latest();
    }

    /// The weight `voter` would have on the current milestone's proof (0 if not eligible).
    function voteWeight(uint256 campaignId, address voter) external view returns (uint256) {
        Campaign storage c = _campaign(campaignId);
        Milestone storage m = _milestones[campaignId][c.nextMilestone];
        if (m.state != MilestoneState.ProofSubmitted) return 0;
        return _donorHistory[campaignId][voter].upperLookupRecent(m.snapshotBlock);
    }

    function hasVoted(uint256 campaignId, uint256 index, uint32 round, address voter) external view returns (bool) {
        return _voted[campaignId][index][round][voter];
    }

    function refundedTo(uint256 campaignId, address donor) external view returns (uint256) {
        return _refunded[campaignId][donor];
    }

    /// What `donor` could claim right now, including deadlines that have passed but not been applied.
    function claimableRefund(uint256 campaignId, address donor) external view returns (uint256) {
        Campaign storage c = _campaign(campaignId);
        uint256 pool = c.refundPool;
        if (c.status == CampaignStatus.Active) {
            if (_dueDeadline(c) == RefundReason.None) return 0;
            pool += c.totalDonated - c.released;
        }
        return _claimable(campaignId, c, donor, pool);
    }

    // ─── Internals ──────────────────────────────────────────────────────────────────
    function _campaign(uint256 campaignId) internal view returns (Campaign storage c) {
        c = _campaigns[campaignId];
        if (c.org == address(0)) revert UnknownCampaign();
    }

    function _dueDeadline(Campaign storage c) internal view returns (RefundReason) {
        if (block.timestamp > c.fundingDeadline && c.totalDonated < c.goal) return RefundReason.GoalNotMet;
        if (block.timestamp > c.completionDeadline) return RefundReason.CompletionDeadlinePassed;
        return RefundReason.None;
    }

    function _isActive(Campaign storage c) internal view returns (bool) {
        return c.status == CampaignStatus.Active && _dueDeadline(c) == RefundReason.None;
    }

    function _applyDeadlines(uint256 campaignId, Campaign storage c) internal {
        if (c.status != CampaignStatus.Active) return;
        RefundReason due = _dueDeadline(c);
        if (due != RefundReason.None) _makeRefundable(campaignId, c, due);
    }

    function _makeRefundable(uint256 campaignId, Campaign storage c, RefundReason reason) internal {
        c.status = CampaignStatus.Refundable;
        c.refundReason = reason;
        c.refundPool += c.totalDonated - c.released; // only money never paid out (Rs 400, not Rs 600)
        emit CampaignRefundable(campaignId, reason, c.refundPool);
    }

    function _claimable(uint256 campaignId, Campaign storage c, address donor, uint256 pool)
        internal
        view
        returns (uint256)
    {
        uint256 contribution = _donorHistory[campaignId][donor].latest();
        if (contribution == 0 || c.totalDonated == 0) return 0;
        uint256 entitled = (contribution * pool) / c.totalDonated; // rounds down; dust stays in the contract
        uint256 already = _refunded[campaignId][donor];
        return entitled > already ? entitled - already : 0;
    }

    /// Sends AVAX without copying return data, so a recipient can't grief with a huge reply.
    function _send(address to, uint256 amount, uint256 gasLimit) internal returns (bool ok) {
        assembly ("memory-safe") {
            ok := call(gasLimit, to, amount, 0, 0, 0, 0)
        }
    }
}
