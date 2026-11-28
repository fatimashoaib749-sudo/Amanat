import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import BackLink from './BackLink.jsx'

const navigate = vi.hoisted(() => vi.fn())

vi.mock('react-router', () => ({ useNavigate: () => navigate }))

function setHistoryIndex(idx) {
  window.history.replaceState({ idx }, '')
}

describe('BackLink', () => {
  beforeEach(() => {
    navigate.mockReset()
    window.history.replaceState(null, '', '/')
  })

  afterEach(cleanup)

  it('uses browser back when the app has history', async () => {
    setHistoryIndex(2)
    render(<BackLink to="/campaigns">Back</BackLink>)

    await userEvent.click(screen.getByRole('button', { name: /back/i }))

    expect(navigate).toHaveBeenCalledWith(-1)
    expect(navigate).toHaveBeenCalledTimes(1)
  })

  it('replaces the current entry with the fallback when there is no app history', async () => {
    setHistoryIndex(0)
    render(<BackLink to="/campaigns">Back</BackLink>)

    await userEvent.click(screen.getByRole('button', { name: /back/i }))

    expect(navigate).toHaveBeenCalledWith('/campaigns', { replace: true })
    expect(navigate).toHaveBeenCalledTimes(1)
  })

  it('reads history state at click time, not render time', async () => {
    setHistoryIndex(0)
    render(<BackLink to="/campaigns">Back</BackLink>)
    setHistoryIndex(2)

    await userEvent.click(screen.getByRole('button', { name: /back/i }))

    expect(navigate).toHaveBeenCalledWith(-1)
  })
})
