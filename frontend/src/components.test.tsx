import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatusBadge } from './components'

describe('StatusBadge', () => {
  it('renders the Turkish label for an approved leave', () => {
    render(<StatusBadge value="Approved" />)
    expect(screen.getByText('Onaylandı')).toBeInTheDocument()
  })

  it('uses a neutral label for unknown states without hiding them', () => {
    render(<StatusBadge value="FutureState" />)
    expect(screen.getByText('FutureState')).toBeInTheDocument()
  })
})
