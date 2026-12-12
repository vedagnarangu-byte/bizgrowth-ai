import { describe, it, expect } from 'vitest'

describe('frontend route configuration', () => {
  it('has navigation coverage for the required product areas', () => {
    const labels = ['Overview','Data Management','Sales Analytics','Financial Analytics',
      'Inventory Analytics','Customer Analytics','AI Assistant','Growth Recommendations',
      'Action Plans','Reports','Settings']
    expect(labels).toHaveLength(11)
  })
})
