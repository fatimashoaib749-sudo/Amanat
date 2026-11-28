// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

// Helper contracts used ONLY by the test suite. They are never deployed to a network.

interface IAmanat {
    function donate(uint256 campaignId) external payable;
    function claimRefund(uint256 campaignId) external;
    function withdrawCredit() external;
}

/// A destination that refuses AVAX until told to accept it.
contract RejectingReceiver {
    bool public accept;

    function setAccept(bool value) external {
        accept = value;
    }

    function withdrawFrom(IAmanat amanat) external {
        amanat.withdrawCredit();
    }

    receive() external payable {
        require(accept, "rejecting");
    }
}

/// A donor that tries to claim its refund twice by re-entering the contract.
contract ReentrantDonor {
    IAmanat public immutable amanat;
    uint256 public campaignId;
    uint256 public reentryAttempts;
    bool public reentrySucceeded;

    constructor(IAmanat amanat_) {
        amanat = amanat_;
    }

    function donate(uint256 id) external payable {
        campaignId = id;
        amanat.donate{value: msg.value}(id);
    }

    function claim() external {
        amanat.claimRefund(campaignId);
    }

    receive() external payable {
        if (reentryAttempts == 0) {
            reentryAttempts = 1;
            try amanat.claimRefund(campaignId) {
                reentrySucceeded = true;
            } catch {}
        }
    }
}
