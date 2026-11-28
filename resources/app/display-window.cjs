'use strict';

const fs = require('node:fs');
const path = require('node:path');

const modes = ['windowed', 'borderless', 'fullscreen'];
const resolutions = ['auto', '1280x720', '1600x900', '1920x1080', '2560x1440'];
const limits = ['monitor', '30', '60', '120', '144'];
const choices = { windowMode: modes, resolution: resolutions, frameLimit: limits };
const defaults = { windowMode: 'windowed', resolution: 'auto', frameLimit: 'monitor' };

function readDisplaySettings(profile) {
  try {
    const saved = JSON.parse(fs.readFileSync(path.join(profile, 'display.json'), 'utf8'));
    return Object.fromEntries(Object.entries(defaults).map(([key, fallback]) =>
      [key, choices[key].includes(saved?.[key]) ? saved[key] : fallback]));
  } catch {
    return { ...defaults };
  }
}

function writeDisplaySettings(profile, settings) {
  const filename = path.join(profile, 'display.json');
  const temporary = filename + '.tmp';
  fs.writeFileSync(temporary, JSON.stringify(settings) + '\n');
  fs.renameSync(temporary, filename);
}

function windowedSize(resolution, scaleFactor, fallback) {
  if (resolution === 'auto') return fallback;
  return resolution.split('x').map(size => Math.round(Number(size) / scaleFactor));
}

function createDisplayWindow({ title, icon, minWidth, minHeight, webPreferences, profile, isGameFrame }) {
  const { BaseWindow, WebContentsView, ipcMain, screen } = require('electron');
  const windows = process.platform === 'win32';
  const view = new WebContentsView({ webPreferences });
  const contents = view.webContents;
  const backgroundColor = '#0b1220';
  view.setBackgroundColor(backgroundColor);

  let settings = windows ? readDisplaySettings(profile) : { ...defaults };
  let activeWindow, shown = false, notification;
  let lastWindowedSize = [1440, 900];

  function displayFor(window) {
    return window ? screen.getDisplayMatching(window.getBounds()) : screen.getPrimaryDisplay();
  }

  function snapshot() {
    const { scaleFactor, displayFrequency } = displayFor(activeWindow);
    const [width, height] = activeWindow.getContentSize();
    return { ...settings, width: Math.round(width * scaleFactor), height: Math.round(height * scaleFactor),
      refreshRate: Number.isFinite(displayFrequency) && displayFrequency > 0 ? Math.round(displayFrequency) : null };
  }

  function notify() {
    if (!windows) return;
    clearTimeout(notification);
    notification = setTimeout(() => {
      if (activeWindow && !contents.isDestroyed() && !contents.isLoadingMainFrame()) {
        contents.send('shadow-mandate:display-changed', snapshot());
      }
    }, 80);
  }

  function resize(window) {
    if (window !== activeWindow) return;
    const [width, height] = window.getContentSize();
    const current = view.getBounds();
    if (width !== current.width || height !== current.height) view.setBounds({ x: 0, y: 0, width, height });
    notify();
  }

  function fitWindow(window, display, resolution, anchor) {
    const { x, y, width, height } = display.workArea;
    const frame = window.getBounds();
    const [contentWidth, contentHeight] = window.getContentSize();
    const frameWidth = Math.max(0, frame.width - contentWidth);
    const frameHeight = Math.max(0, frame.height - contentHeight);
    const [wantedWidth, wantedHeight] = windowedSize(resolution, display.scaleFactor, lastWindowedSize);
    const fitWidth = Math.min(width, wantedWidth + frameWidth);
    const fitHeight = Math.min(height, wantedHeight + frameHeight);
    // Leave room for Windows to round the frame insets at fractional DPI.
    window.setMinimumSize(Math.max(1, Math.min(fitWidth - 4, minWidth)), Math.max(1, Math.min(fitHeight - 4, minHeight)));
    window.setBounds({
      x: Math.max(x, Math.min(x + width - fitWidth, Math.round(anchor.x + (anchor.width - fitWidth) / 2))),
      y: Math.max(y, Math.min(y + height - fitHeight, Math.round(anchor.y + (anchor.height - fitHeight) / 2))),
      width: fitWidth,
      height: fitHeight,
    });
    const [actualWidth, actualHeight] = window.getContentSize();
    const bounds = window.getBounds();
    const correctedWidth = Math.min(width, bounds.width + fitWidth - frameWidth - actualWidth);
    const correctedHeight = Math.min(height, bounds.height + fitHeight - frameHeight - actualHeight);
    if (correctedWidth !== bounds.width || correctedHeight !== bounds.height) {
      window.setBounds({ ...bounds, width: correctedWidth, height: correctedHeight });
    }
  }

  function switchWindow(next, display) {
    const previous = activeWindow;
    const framed = next.windowMode === 'windowed';
    const borderless = next.windowMode === 'borderless';
    // Electron's Windows fullscreen path needs the thick frame style.
    const window = new BaseWindow({
      title, ...(icon ? { icon } : {}), show: false, frame: framed, thickFrame: !borderless, roundedCorners: framed,
      resizable: !borderless, maximizable: framed, fullscreenable: !borderless,
      backgroundColor, ...display.bounds,
    });
    if (process.platform !== 'darwin') window.setMenu(null);

    try {
      if (framed) fitWindow(window, display, next.resolution, display.workArea);
      else window.setBounds(display.bounds);
      if (next.windowMode === 'fullscreen') window.setFullScreen(true);
      if (previous) {
        previous.hide();
        view.setVisible(false);
        previous.contentView.removeChildView(view);
      }
      window.contentView.addChildView(view);
    } catch (error) {
      previous?.contentView.addChildView(view);
      view.setVisible(true);
      if (shown) previous?.show();
      window.destroy();
      throw error;
    }

    activeWindow = window;
    window.on('resize', () => resize(window));
    window.on('move', notify);
    window.on('closed', () => {
      if (activeWindow !== window) return;
      activeWindow = null;
      clearTimeout(notification);
      screen.off('display-metrics-changed', displaysChanged);
      screen.off('display-removed', displaysChanged);
      if (!contents.isDestroyed()) contents.close();
    });
    resize(window);
    if (shown) {
      window.show();
      view.setVisible(true);
      contents.focus();
      resize(window);
    }
    previous?.destroy();
  }

  function applyWindow(next, previous) {
    const display = displayFor(activeWindow);
    if (next.windowMode !== previous.windowMode) {
      if (previous.windowMode === 'windowed' && previous.resolution === 'auto' && !activeWindow.isMaximized()) {
        lastWindowedSize = activeWindow.getContentSize();
      }
      switchWindow(next, display);
    } else if (next.windowMode === 'windowed' && next.resolution !== previous.resolution) {
      if (activeWindow.isMaximized()) activeWindow.unmaximize();
      if (previous.resolution === 'auto') lastWindowedSize = activeWindow.getContentSize();
      fitWindow(activeWindow, display, next.resolution, activeWindow.getBounds());
      resize(activeWindow);
    }
  }

  function displaysChanged() {
    if (settings.windowMode === 'borderless') activeWindow.setBounds(displayFor(activeWindow).bounds);
    resize(activeWindow);
  }

  switchWindow(settings, displayFor());
  if (windows) {
    screen.on('display-metrics-changed', displaysChanged);
    screen.on('display-removed', displaysChanged);
    function fromGame(event) {
      return activeWindow && event.sender === contents && event.senderFrame && !event.senderFrame.parent
        && isGameFrame(event.senderFrame.url);
    }
    ipcMain.handle('shadow-mandate:read-display', event => {
      if (!fromGame(event)) throw Error('Display command unavailable');
      return snapshot();
    });
    ipcMain.handle('shadow-mandate:write-display', (event, key, value) => {
      if (!fromGame(event) || !Object.hasOwn(choices, key) || !choices[key].includes(value)) {
        throw Error('Invalid display setting');
      }
      if (settings[key] !== value) {
        const next = { ...settings, [key]: value };
        applyWindow(next, settings);
        try {
          writeDisplaySettings(profile, next);
        } catch (error) {
          applyWindow(settings, next);
          throw error;
        }
        settings = next;
        notify();
      }
      return snapshot();
    });
  }

  return {
    contents,
    get window() { return activeWindow; },
    show() {
      if (!activeWindow) return;
      shown = true;
      activeWindow.show();
      contents.focus();
      resize(activeWindow);
    },
  };
}

module.exports = { createDisplayWindow, readDisplaySettings, windowedSize };
