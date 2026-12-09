import { app, BrowserWindow } from 'electron'
import { autoUpdater } from 'electron-updater'
import { IPC } from '../shared/api'
import type { UpdateState } from '../shared/types'

function emit(state: UpdateState): void {
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send(IPC.updateState, state)
  }
}

function describeError(message: string): string {
  if (message.includes('404')) return '未找到更新源：仓库为私有或尚未发布 Release'
  const firstLine = message.split('\n')[0].trim()
  return firstLine.length > 160 ? `${firstLine.slice(0, 160)}…` : firstLine
}

export function initUpdater(): void {
  if (!app.isPackaged) return

  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('checking-for-update', () => emit({ status: 'checking' }))
  autoUpdater.on('update-available', (info) => emit({ status: 'available', version: info.version }))
  autoUpdater.on('update-not-available', (info) => emit({ status: 'up-to-date', version: info.version }))
  autoUpdater.on('download-progress', (progress) =>
    emit({ status: 'downloading', percent: progress.percent })
  )
  autoUpdater.on('update-downloaded', (info) => emit({ status: 'downloaded', version: info.version }))
  autoUpdater.on('error', (error) => emit({ status: 'error', message: describeError(error.message) }))
}

export function checkForUpdates(): void {
  if (!app.isPackaged) {
    emit({ status: 'error', message: '开发模式下不检查更新' })
    return
  }
  void autoUpdater.checkForUpdates()
}

export function installUpdate(): void {
  if (!app.isPackaged) return
  autoUpdater.quitAndInstall()
}
