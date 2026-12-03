import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { CUSTOM_COLOR, CUSTOM_PREFIX } from '../game/constants';
import {
  LIMITS,
  newId,
  readShareCode,
  saveCustom,
  shareCode,
  useCustom,
  type CustomCategory,
  type CustomQuestion,
} from '../lib/custom';
import { formatNumber, parseGuess, withUnit } from '../lib/format';
import { copyText } from '../lib/share';
import { sfx } from '../lib/sound';
import { notify } from '../net';
import { Icon } from '../pixel/Icon';

const IDEAS = ['Our class', 'Teachers', 'Norway', 'Football', 'Family quiz', 'Inside jokes'];

interface Draft {
  editing: string | null;
  text: string;
  answer: string;
  unit: string;
  fact: string;
  year: boolean;
}
const emptyDraft = (): Draft => ({ editing: null, text: '', answer: '', unit: '', fact: '', year: false });

/** two-step button: first tap asks, second tap does it */
function ConfirmButton({ label, sure, onConfirm, className }: { label: string; sure: string; onConfirm: () => void; className?: string }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const t = setTimeout(() => setAsking(false), 3000);
    return () => clearTimeout(t);
  }, [asking]);
  return (
    <button
      type="button"
      className={(className ?? 'btn ghost small') + (asking ? ' danger' : '')}
      onClick={() => (asking ? (setAsking(false), onConfirm()) : setAsking(true))}
    >
      {asking ? sure : label}
    </button>
  );
}

function QuestionForm({ cat, draft, setDraft, onSave }: { cat: CustomCategory; draft: Draft; setDraft: (d: Draft) => void; onSave: (q: CustomQuestion) => void }) {
  const parsed = parseGuess(draft.answer);
  const textRef = useRef<HTMLInputElement>(null);
  const ok = draft.text.trim().length > 0 && parsed !== null;
  const full = !draft.editing && cat.questions.length >= LIMITS.questions;

  const save = () => {
    if (!ok || full) {
      if (!ok) sfx.error();
      return;
    }
    onSave({
      id: draft.editing ?? newId(),
      text: draft.text.trim(),
      answer: parsed!,
      unit: draft.unit.trim(),
      fact: draft.fact.trim(),
      year: draft.year,
    });
    setDraft(emptyDraft());
    textRef.current?.focus();
  };

  useEffect(() => {
    if (draft.editing) textRef.current?.focus();
  }, [draft.editing]);

  return (
    <form
      className={'ce-form' + (draft.editing ? ' editing' : '')}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="ce-form-title pixel">{draft.editing ? 'EDIT QUESTION' : 'ADD A QUESTION'}</div>
      <label className="field-label" htmlFor="ce-text">
        Question
      </label>
      <input
        id="ce-text"
        ref={textRef}
        className="field"
        maxLength={LIMITS.text}
        placeholder="e.g. How many students are in our class?"
        value={draft.text}
        onChange={(e) => setDraft({ ...draft, text: e.target.value })}
      />
      <div className="ce-row">
        <div className="ce-col">
          <label className="field-label" htmlFor="ce-answer">
            Answer (a number)
          </label>
          <input
            id="ce-answer"
            className="field"
            inputMode="decimal"
            autoComplete="off"
            maxLength={40}
            placeholder={draft.year ? 'e.g. 1905' : 'e.g. 27 or 3 million'}
            value={draft.answer}
            onChange={(e) => setDraft({ ...draft, answer: e.target.value })}
          />
        </div>
        <div className="ce-col small-col">
          <label className="field-label" htmlFor="ce-unit">
            Unit (optional)
          </label>
          <input
            id="ce-unit"
            className="field"
            maxLength={LIMITS.unit}
            placeholder="students"
            disabled={draft.year}
            value={draft.year ? '' : draft.unit}
            onChange={(e) => setDraft({ ...draft, unit: e.target.value })}
          />
        </div>
      </div>
      <label className="ce-check">
        <input type="checkbox" checked={draft.year} onChange={(e) => setDraft({ ...draft, year: e.target.checked })} />
        <span>The answer is a year</span>
      </label>
      <label className="field-label" htmlFor="ce-fact">
        Fun fact shown after the answer (optional)
      </label>
      <input
        id="ce-fact"
        className="field"
        maxLength={LIMITS.fact}
        placeholder="e.g. Five of us were born in May!"
        value={draft.fact}
        onChange={(e) => setDraft({ ...draft, fact: e.target.value })}
      />
      <div className="ce-form-foot">
        <span className="small">
          {draft.answer.trim() === '' ? (
            <span className="muted">Players guess a number, so every answer must be one.</span>
          ) : parsed === null ? (
            <span className="bad">That answer isn't a number</span>
          ) : (
            <span>
              Answer = <b>{draft.year ? String(parsed) : formatNumber(parsed)}</b>
            </span>
          )}
        </span>
        <span className="ce-form-btns">
          {draft.editing && (
            <button type="button" className="btn ghost small" onClick={() => setDraft(emptyDraft())}>
              CANCEL
            </button>
          )}
          <button className="btn small" disabled={!ok || full}>
            {draft.editing ? 'SAVE' : full ? 'FULL' : 'ADD'}
          </button>
        </span>
      </div>
    </form>
  );
}

/** start-screen editor for the host's own categories */
export function CategoryEditor({ onClose }: { onClose: () => void }) {
  const cats = useCustom();
  const [selected, setSelected] = useState<string | null>(cats[0]?.id ?? null);
  const [importing, setImporting] = useState(false);
  const [importText, setImportText] = useState('');
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const cat = cats.find((c) => c.id === selected) ?? null;

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const update = (c: CustomCategory) => saveCustom(cats.map((x) => (x.id === c.id ? c : x)));

  const create = (name = '') => {
    if (cats.length >= LIMITS.categories) return notify(`You can have up to ${LIMITS.categories} categories.`, 'error');
    const c: CustomCategory = { id: CUSTOM_PREFIX + newId(), name: name || `My category ${cats.length + 1}`, questions: [] };
    saveCustom([...cats, c]);
    setSelected(c.id);
    setImporting(false);
    setDraft(emptyDraft());
    sfx.click();
  };

  const doImport = () => {
    const c = readShareCode(importText);
    if (!c) return notify("That doesn't look like a CLOSEST category code.", 'error');
    if (cats.length >= LIMITS.categories) return notify(`You can have up to ${LIMITS.categories} categories.`, 'error');
    saveCustom([...cats, c]);
    setSelected(c.id);
    setImporting(false);
    setImportText('');
    notify(`Imported "${c.name}" with ${c.questions.length} questions.`);
  };

  const saveQuestion = (q: CustomQuestion) => {
    if (!cat) return;
    const exists = cat.questions.some((x) => x.id === q.id);
    update({ ...cat, questions: exists ? cat.questions.map((x) => (x.id === q.id ? q : x)) : [...cat.questions, q] });
    sfx.lock();
  };

  return createPortal(
    <div className="modal-back" onClick={onClose}>
      <div className="box panel modal cat-editor" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="My categories">
        <div className="ce-head">
          <h2 className="panel-title pixel">MY CATEGORIES</h2>
          <button className="btn ghost square small" onClick={onClose} aria-label="Close">
            <Icon name="close" px={2} />
          </button>
        </div>
        <p className="small muted ce-intro">
          Make your own questions. When you host, your categories show up in the room settings next to the normal ones. They're saved in this
          browser.
        </p>

        <div className="ce-body">
          <aside className="ce-list">
            {cats.map((c) => (
              <button
                key={c.id}
                className={'ce-cat' + (c.id === selected && !importing ? ' on' : '')}
                onClick={() => {
                  setSelected(c.id);
                  setImporting(false);
                  setDraft(emptyDraft());
                }}
              >
                <Icon name="pencil" px={2} />
                <span className="ce-cat-name">{c.name}</span>
                <span className="ce-cat-count">{c.questions.length}</span>
              </button>
            ))}
            <button className="btn small ce-new" onClick={() => create()}>
              + NEW CATEGORY
            </button>
            <button className={'btn ghost small ce-new' + (importing ? ' on' : '')} onClick={() => setImporting(true)}>
              IMPORT A CODE
            </button>
          </aside>

          <section className="ce-detail">
            {importing ? (
              <div className="ce-import">
                <div className="ce-form-title pixel">IMPORT A CATEGORY</div>
                <p className="small muted">Paste a code someone copied with "Copy share code".</p>
                <textarea
                  className="field ce-import-field"
                  placeholder="CLOSEST-CAT:…"
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  autoFocus
                />
                <div className="ce-form-btns">
                  <button className="btn ghost small" onClick={() => setImporting(false)}>
                    CANCEL
                  </button>
                  <button className="btn small" disabled={!importText.trim()} onClick={doImport}>
                    IMPORT
                  </button>
                </div>
              </div>
            ) : !cat ? (
              <div className="ce-empty">
                <Icon name="pencil" px={4} />
                <p>Make a category about anything: your class, your teachers, your town, your favourite game.</p>
                <div className="ce-ideas">
                  {IDEAS.map((idea) => (
                    <button key={idea} className="chip" onClick={() => create(idea)}>
                      + {idea}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <div className="ce-name-row">
                  <span className="ce-swatch" style={{ background: CUSTOM_COLOR }} aria-hidden />
                  <input
                    className="field ce-name"
                    aria-label="Category name"
                    maxLength={LIMITS.name}
                    value={cat.name}
                    onChange={(e) => update({ ...cat, name: e.target.value })}
                    onBlur={() => !cat.name.trim() && update({ ...cat, name: 'My category' })}
                  />
                </div>

                <QuestionForm key={cat.id} cat={cat} draft={draft} setDraft={setDraft} onSave={saveQuestion} />

                <div className="ce-qhead">
                  <span className="field-label">
                    {cat.questions.length} question{cat.questions.length === 1 ? '' : 's'}
                  </span>
                  {cat.questions.length > 0 && cat.questions.length < 5 && <span className="small muted">Add at least 5 so they don't repeat too often.</span>}
                </div>
                {cat.questions.length === 0 ? (
                  <p className="small muted ce-none">No questions yet. A category needs at least one to show up in the game.</p>
                ) : (
                  <ol className="ce-questions">
                    {cat.questions.map((q) => (
                      <li key={q.id} className={draft.editing === q.id ? 'editing' : ''}>
                        <span className="ce-q">
                          <span className="ce-q-text">{q.text}</span>
                          <span className="small ce-q-answer">= {withUnit(q.answer, q.unit, q.year)}</span>
                        </span>
                        <button
                          className="btn ghost square small"
                          aria-label="Edit question"
                          onClick={() =>
                            setDraft({ editing: q.id, text: q.text, answer: String(q.answer), unit: q.unit, fact: q.fact, year: q.year })
                          }
                        >
                          <Icon name="pencil" px={2} />
                        </button>
                        <button
                          className="btn ghost square small"
                          aria-label="Delete question"
                          onClick={() => {
                            update({ ...cat, questions: cat.questions.filter((x) => x.id !== q.id) });
                            if (draft.editing === q.id) setDraft(emptyDraft());
                          }}
                        >
                          <Icon name="close" px={2} />
                        </button>
                      </li>
                    ))}
                  </ol>
                )}

                <div className="ce-cat-actions">
                  <button
                    className="btn ghost small"
                    disabled={cat.questions.length === 0}
                    onClick={async () =>
                      notify((await copyText(shareCode(cat))) ? 'Share code copied! Send it to a friend to import.' : 'Could not copy the code.')
                    }
                  >
                    <Icon name="copy" px={2} /> COPY SHARE CODE
                  </button>
                  <ConfirmButton
                    label="DELETE CATEGORY"
                    sure="SURE? TAP AGAIN"
                    onConfirm={() => {
                      const rest = cats.filter((c) => c.id !== cat.id);
                      saveCustom(rest);
                      setSelected(rest[0]?.id ?? null);
                      setDraft(emptyDraft());
                    }}
                  />
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>,
    document.body,
  );
}
