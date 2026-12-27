import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import StatCard from './StatCard'

describe('StatCard', () => {
  it('renders title, value, and subtitle', () => {
    render(
      <StatCard
        title="Total Projects"
        value={6}
        subtitle="Across workspace"
      />
    )

    expect(screen.getByText('Total Projects')).toBeInTheDocument()
    expect(screen.getByText('6')).toBeInTheDocument()
    expect(screen.getByText('Across workspace')).toBeInTheDocument()
  })
})
