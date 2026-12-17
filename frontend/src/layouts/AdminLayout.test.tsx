// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { AdminLayout } from './AdminLayout'

vi.mock('../features/authentication/useRole', () => ({
  useRole: () => ({ user: { name: 'Test Admin', title: 'Administrator' }, signOut: vi.fn() }),
}))
vi.mock('../components/common/ThemeToggle', () => ({ ThemeToggle: () => <button type="button">Theme</button> }))

afterEach(cleanup)

function renderAdmin() {
  render(<MemoryRouter initialEntries={['/admin']}><Routes>
    <Route path="/admin" element={<AdminLayout />}>
      <Route index element={<p>Overview page</p>} />
      <Route path="learn" element={<p>Learn page</p>} />
    </Route>
  </Routes></MemoryRouter>)
}

it('opens the administrator menu and closes it after navigation', async () => {
  renderAdmin()
  const headerControls = document.querySelector('.admin-sidebar__header-controls') as HTMLElement
  expect(within(headerControls).getByRole('button', { name: 'BM' })).toBeTruthy()
  expect(within(headerControls).getByRole('button', { name: 'EN' })).toBeTruthy()
  expect(within(headerControls).getByRole('button', { name: 'Theme' })).toBeTruthy()
  const toggle = screen.getByRole('button', { name: /menu pentadbir|administrator menu/i })
  const menu = document.getElementById('admin-mobile-navigation')
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  expect(menu?.classList.contains('admin-sidebar__menu--open')).toBe(false)

  await userEvent.click(toggle)
  expect(toggle.getAttribute('aria-expanded')).toBe('true')
  expect(menu?.classList.contains('admin-sidebar__menu--open')).toBe(true)
  expect(menu?.textContent).toContain('Test Admin')

  await userEvent.click(screen.getByRole('link', { name: /Kandungan pembelajaran|Learn content/i }))
  expect(screen.getByText('Learn page')).toBeTruthy()
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
  expect(menu?.classList.contains('admin-sidebar__menu--open')).toBe(false)
})

it('dismisses the administrator menu with Escape', async () => {
  renderAdmin()
  const toggle = screen.getByRole('button', { name: /menu pentadbir|administrator menu/i })
  await userEvent.click(toggle)
  fireEvent.keyDown(toggle, { key: 'Escape' })
  expect(toggle.getAttribute('aria-expanded')).toBe('false')
})
