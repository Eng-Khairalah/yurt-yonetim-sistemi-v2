import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConfirmationProvider } from './confirmation-provider'
import { useConfirmation } from './useConfirmation'

afterEach(cleanup)

function ConfirmationTrigger({ onResult }: { onResult: (accepted: boolean) => void }) {
  const confirm = useConfirmation()
  return <button onClick={() => { void confirm({ title: 'Öğrenci durumunu değiştir', description: 'Seçilen öğrenci pasif duruma alınacak.', affectedRecord: 'Öğrenci 2026-104 · Ayşe Yılmaz', currentState: 'Aktif', proposedState: 'Pasif', consequences: 'Yeni yerleşim işlemleri engellenir.', tone: 'danger' }).then(onResult) }}>Durumu değiştir</button>
}

describe('ConfirmationProvider', () => {
  it('shows record context and resolves a confirmed action', async () => {
    const onResult = vi.fn()
    render(<ConfirmationProvider><ConfirmationTrigger onResult={onResult} /></ConfirmationProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Durumu değiştir' }))
    expect(screen.getByRole('alertdialog', { name: 'Öğrenci durumunu değiştir' })).toBeVisible()
    expect(screen.getByText('Öğrenci 2026-104 · Ayşe Yılmaz')).toBeVisible()
    expect(screen.getByText('Yeni yerleşim işlemleri engellenir.')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Onayla' }))
    expect(await screen.findByRole('button', { name: 'Durumu değiştir' })).toBeVisible()
    expect(onResult).toHaveBeenCalledWith(true)
  })

  it('cancels when Escape is pressed', async () => {
    const onResult = vi.fn()
    render(<ConfirmationProvider><ConfirmationTrigger onResult={onResult} /></ConfirmationProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Durumu değiştir' }))
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' })
    expect(await screen.findByRole('button', { name: 'Durumu değiştir' })).toBeVisible()
    expect(onResult).toHaveBeenCalledWith(false)
  })
})
