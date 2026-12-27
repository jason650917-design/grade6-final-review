import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LocalTransfer } from './Cloud';
import { STORAGE_KEY, StudyProvider, createInitialState, useStudy } from '../context/StudyContext';

function ProfileSwitchButton() {
  const { switchProfile } = useStudy();
  return (
    <>
      <button type="button" onClick={() => switchProfile('anzhu')}>切到安筑</button>
      <button type="button" onClick={() => switchProfile('anbo')}>切到安博</button>
    </>
  );
}

function setupTransfer() {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
  localStorage.setItem(
    `${STORAGE_KEY}_anbo`,
    JSON.stringify({ ...createInitialState('安博'), xp: 100, totalAnswered: 10 }),
  );
  localStorage.setItem(
    `${STORAGE_KEY}_anzhu`,
    JSON.stringify({ ...createInitialState('安筑'), xp: 480, totalAnswered: 36, teacherPinHash: 'hidden' }),
  );
  return render(
    <StudyProvider>
      <ProfileSwitchButton />
      <LocalTransfer />
    </StudyProvider>,
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('LocalTransfer', () => {
  it('copies anzhu backup JSON, displays textarea, and clears it when switching profiles', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    setupTransfer();
    fireEvent.click(screen.getByText('切到安筑'));
    fireEvent.click(screen.getByText('複製備份文字'));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });

    const copied = writeText.mock.calls[0][0] as string;
    const parsed = JSON.parse(copied) as Record<string, unknown>;
    expect(parsed.sourceProfile).toBe('anzhu');
    expect(parsed.studentName).toBe('安筑');
    expect(parsed.xp).toBe(480);
    expect(parsed.totalAnswered).toBe(36);
    expect('teacherPinHash' in parsed).toBe(false);

    const textarea = screen.getByLabelText('安筑的備份文字') as HTMLTextAreaElement;
    expect(textarea.value).toBe(copied);

    fireEvent.click(screen.getByText('切到安博'));
    expect(screen.queryByLabelText('安筑的備份文字')).toBeNull();
    expect(screen.queryByLabelText('安博的備份文字')).toBeNull();
  });

  it('uses navigator.share with a JSON File when supported', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    Object.defineProperty(navigator, 'canShare', { value: canShare, configurable: true });

    setupTransfer();
    fireEvent.click(screen.getByText('切到安筑'));
    fireEvent.click(screen.getByText('分享／存到檔案（iPad 用這個）'));

    await waitFor(() => {
      expect(share).toHaveBeenCalledTimes(1);
    });

    const payload = share.mock.calls[0][0] as { files?: File[]; title?: string };
    expect(payload.title).toBe('安筑學習進度備份');
    expect(payload.files).toHaveLength(1);
    expect(payload.files![0].name).toMatch(/^anzhu-\d+\.json$/);
    expect(payload.files![0].type).toBe('application/json');
    expect(await screen.findByText(/已開啟分享選單/)).toBeTruthy();
  });

  it('falls back to copy and shows backup textarea when navigator.share is unavailable', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    setupTransfer();
    fireEvent.click(screen.getByText('切到安筑'));
    fireEvent.click(screen.getByText('分享／存到檔案（iPad 用這個）'));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByLabelText('安筑的備份文字')).toBeTruthy();
    expect(screen.getByText(/此瀏覽器不支援直接分享檔案/)).toBeTruthy();
  });
});
