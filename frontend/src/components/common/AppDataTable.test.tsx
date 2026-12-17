// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AppDataTable, Column } from './AppDataTable'

beforeEach(() => {
  vi.stubGlobal('Option', function Option(text: string, value: string) {
    const option = document.createElement('option')
    option.text = text
    option.value = value
    return option
  })
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('shows React-rendered values in a responsive child row', () => {
  render(<AppDataTable data={[{ reference: 'SCAI 0001', category: 'Recyclable Waste' }]}>
    <Column title="Report" data="reference" options={{ className: 'all' }}>
      {(value: string) => <strong>{value}</strong>}
    </Column>
    <Column title="Category" data="category" options={{ className: 'none' }}>
      {(value: string) => <span>{value}</span>}
    </Column>
  </AppDataTable>)

  const reportCell = screen.getByText('SCAI 0001').closest('td')
  expect(reportCell).toBeTruthy()
  fireEvent.click(reportCell!)

  const childRow = document.querySelector('tr.child')
  expect(childRow?.textContent).toContain('Recyclable Waste')
  expect(childRow?.textContent).not.toContain('[object HTMLDivElement]')
})
