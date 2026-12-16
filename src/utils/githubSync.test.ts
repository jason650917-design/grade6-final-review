import { describe, expect, it } from 'vitest';
import {
  decodeSharePack,
  decodeUtf8Base64,
  encodeSharePack,
  encodeUtf8Base64,
  hashPin,
  mergeClassContent,
  verifyTeacherPin,
} from './githubSync';
import { createInitialState } from '../context/StudyContext';
import { ClassContentPayload, Flashcard, Question } from '../types/study';

const sampleQuestion: Question = {
  id: 'remote-q1',
  subjectId: 'math',
  unitId: 'ma-u5',
  type: 'single',
  difficulty: 'easy',
  prompt: '測試雲端題目：4:6 的最簡整數比？',
  options: ['2：3', '3：2', '4：6', '1：2'],
  answer: '2：3',
  explanation: '同除 2',
  source: 'custom',
};

const sampleFlashcard: Flashcard = {
  id: 'remote-fc1',
  subjectId: 'english',
  unitId: 'en-u3',
  category: '片語',
  front: 'play baseball',
  back: '打棒球',
  speakText: 'play baseball',
  source: 'custom',
};

describe('githubSync', () => {
  it('encodes and decodes UTF-8 Base64 cleanly with Traditional Chinese', () => {
    const raw = JSON.stringify({ title: '小六期末考衝刺基地', items: ['國語「翰林版」', '數學（南一）'] });
    const b64 = encodeUtf8Base64(raw);
    expect(decodeUtf8Base64(b64)).toBe(raw);
  });

  it('verifies default PIN 1234 and custom hashed PINs', async () => {
    expect(await verifyTeacherPin('1234')).toBe(true);
    expect(await verifyTeacherPin('0000')).toBe(false);

    const customHash = await hashPin('8899');
    expect(await verifyTeacherPin('8899', customHash)).toBe(true);
    expect(await verifyTeacherPin('1234', customHash)).toBe(false);
  });

  it('merges remote class content with local drafts and deletions', () => {
    const remote: ClassContentPayload = {
      version: 1,
      updatedAt: 1000,
      customUnits: [],
      customQuestions: [sampleQuestion],
      customFlashcards: [sampleFlashcard],
      hiddenBuiltinQuestionIds: [],
      customPublisherOverrides: {},
    };

    const state = createInitialState();
    const initialMerge = mergeClassContent(remote, state);
    expect(initialMerge.customQuestions).toHaveLength(1);
    expect(initialMerge.hasUnpublishedChanges).toBe(false);

    // Local draft override + remote deletion tracking
    state.customQuestions = [{ ...sampleQuestion, prompt: '已修改題幹' }];
    state.deletedRemoteFlashcardIds = ['remote-fc1'];
    const editedMerge = mergeClassContent(remote, state);
    expect(editedMerge.customQuestions).toHaveLength(1);
    expect(editedMerge.customQuestions[0].prompt).toBe('已修改題幹');
    expect(editedMerge.customFlashcards).toHaveLength(0);
    expect(editedMerge.hasUnpublishedChanges).toBe(true);
    expect(editedMerge.pendingChangeCount).toBe(2);
  });

  it('encodes and decodes URL share packs cleanly', () => {
    const encoded = encodeSharePack([sampleQuestion], [sampleFlashcard]);
    const decoded = decodeSharePack(`https://jason650917-design.github.io/grade6-final-review/#pack=${encoded}`);
    expect(decoded).not.toBeNull();
    expect(decoded?.q).toHaveLength(1);
    expect(decoded?.q[0].prompt).toBe(sampleQuestion.prompt);
    expect(decoded?.f).toHaveLength(1);
    expect(decoded?.f[0].front).toBe('play baseball');

    expect(decodeSharePack('#pack=invalid!!!')).toBeNull();
  });
});
