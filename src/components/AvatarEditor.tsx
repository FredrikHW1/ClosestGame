import { useState } from 'react';
import { AVATAR_COLORS, AVATAR_HAT_COUNT, AVATAR_KIND_COUNT, NAME_MAX } from '../game/constants';
import type { Profile } from '../lib/profile';
import { randomAvatar, randomName } from '../lib/profile';
import { sfx } from '../lib/sound';
import { Avatar, avatarNames, hatNames } from '../pixel/Avatar';
import { Icon } from '../pixel/Icon';
import { PixelEditor } from './PixelEditor';
import { MAX_DRAWINGS, loadDrawings, saveDrawings, type SavedDrawing } from '../pixel/drawing';
import { notify } from '../net';

interface Props {
  profile: Profile;
  onChange: (p: Profile) => void;
  autoFocusName?: boolean;
}

type Tab = 'kind' | 'color' | 'hat' | 'mine';
const wrap = (n: number, max: number) => (n + max) % max;
const COUNTS: Record<Exclude<Tab, 'mine'>, number> = { kind: AVATAR_KIND_COUNT, color: AVATAR_COLORS.length, hat: AVATAR_HAT_COUNT };

export function AvatarEditor({ profile, onChange, autoFocusName }: Props) {
  const { avatar } = profile;
  const [tab, setTab] = useState<Tab>(avatar.px ? 'mine' : 'kind');
  const [drawings, setDrawings] = useState<SavedDrawing[]>(loadDrawings);
  /** null = closed, 'new' = blank drawing, or the id being edited */
  const [drawing, setDrawing] = useState<string | null>(null);
  const current = drawings.find((d) => d.code === avatar.px) ?? null;

  const setAvatar = (patch: Partial<typeof avatar>) => {
    sfx.click();
    onChange({ ...profile, avatar: { ...avatar, ...patch } });
  };
  const storeDrawings = (list: SavedDrawing[]) => {
    setDrawings(list);
    saveDrawings(list);
  };
  // the arrows step through whatever the open tab is about
  const step = (dir: 1 | -1) => {
    if (tab === 'mine') {
      if (!drawings.length) return;
      const i = drawings.findIndex((d) => d.code === avatar.px);
      return setAvatar({ px: drawings[wrap((i === -1 ? (dir === 1 ? -1 : 0) : i) + dir, drawings.length)].code });
    }
    const patch = { [tab]: wrap(avatar[tab] + dir, COUNTS[tab]) } as Partial<typeof avatar>;
    // picking a ready-made character replaces a drawing
    setAvatar(tab === 'kind' ? { ...patch, px: undefined } : patch);
  };

  const label = avatar.px
    ? tab === 'hat'
      ? hatNames[avatar.hat]
      : tab === 'color'
        ? `Colour ${avatar.color + 1}`
        : (current?.name ?? 'My drawing')
    : tab === 'kind' || tab === 'mine'
      ? avatarNames[avatar.kind]
      : tab === 'hat'
        ? hatNames[avatar.hat]
        : `Colour ${avatar.color + 1}`;

  const saveDrawing = (name: string, code: string) => {
    const editing = drawing && drawing !== 'new' ? drawing : null;
    if (editing) storeDrawings(drawings.map((d) => (d.id === editing ? { ...d, name, code } : d)));
    else {
      if (drawings.length >= MAX_DRAWINGS) return notify(`You can keep up to ${MAX_DRAWINGS} drawings. Delete one first.`, 'error');
      storeDrawings([...drawings, { id: Math.random().toString(36).slice(2, 10), name, code }]);
    }
    setDrawing(null);
    setTab('mine');
    onChange({ ...profile, avatar: { ...avatar, px: code } });
  };

  return (
    <div className="editor">
      <div className="editor-stage">
        <button className="arrow-btn" aria-label="Previous" onClick={() => step(-1)}>
          <Icon name="chevLeft" px={4} />
        </button>
        <div className="editor-preview" key={`${avatar.kind}-${avatar.color}-${avatar.hat}-${avatar.px ?? ''}`}>
          <Avatar spec={avatar} size={112} className="pop-in" />
          <div className="editor-shadow" />
        </div>
        <button className="arrow-btn" aria-label="Next" onClick={() => step(1)}>
          <Icon name="chevRight" px={4} />
        </button>
      </div>
      <div className="editor-kind pixel">{label}</div>

      <div className="editor-tabs" role="tablist">
        {(
          [
            ['kind', avatar.px ? 'CHARACTER' : `CHARACTER ${avatar.kind + 1}/${AVATAR_KIND_COUNT}`],
            ['mine', 'DRAW'],
            ['color', 'COLOUR'],
            ['hat', `HAT ${avatar.hat}/${AVATAR_HAT_COUNT - 1}`],
          ] as [Tab, string][]
        ).map(([t, text]) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => (sfx.click(), setTab(t))}>
            {text}
          </button>
        ))}
      </div>

      <div className={'picker picker-' + tab} role="radiogroup" aria-label={tab}>
        {tab === 'kind' &&
          Array.from({ length: AVATAR_KIND_COUNT }, (_, i) => (
            <button
              key={i}
              role="radio"
              aria-checked={!avatar.px && avatar.kind === i}
              aria-label={avatarNames[i]}
              title={avatarNames[i]}
              className={'pick' + (!avatar.px && avatar.kind === i ? ' on' : '')}
              onClick={() => setAvatar({ kind: i, px: undefined })}
            >
              <Avatar spec={{ kind: i, color: avatar.color, hat: 0 }} size={30} />
            </button>
          ))}
        {tab === 'color' &&
          AVATAR_COLORS.map((c, i) => (
            <button
              key={c}
              role="radio"
              aria-checked={avatar.color === i}
              aria-label={`Colour ${i + 1}`}
              className={'swatch' + (avatar.color === i ? ' on' : '')}
              style={{ background: c }}
              onClick={() => setAvatar({ color: i })}
            />
          ))}
        {tab === 'hat' &&
          Array.from({ length: AVATAR_HAT_COUNT }, (_, i) => (
            <button
              key={i}
              role="radio"
              aria-checked={avatar.hat === i}
              title={hatNames[i]}
              aria-label={hatNames[i]}
              className={'pick hat' + (avatar.hat === i ? ' on' : '')}
              onClick={() => setAvatar({ hat: i })}
            >
              {i === 0 ? <Icon name="close" px={2} /> : <Avatar spec={{ ...avatar, hat: i }} size={30} />}
            </button>
          ))}
        {tab === 'mine' && (
          <>
            {drawings.map((d) => (
              <button
                key={d.id}
                role="radio"
                aria-checked={avatar.px === d.code}
                aria-label={d.name}
                title={d.name}
                className={'pick' + (avatar.px === d.code ? ' on' : '')}
                onClick={() => setAvatar({ px: d.code })}
              >
                <Avatar spec={{ ...avatar, hat: 0, px: d.code }} size={30} />
              </button>
            ))}
            <button className="pick draw-new" title="Draw a new character" aria-label="Draw a new character" onClick={() => (sfx.click(), setDrawing('new'))}>
              <Icon name="pencil" px={2} />
              <span>NEW</span>
            </button>
          </>
        )}
      </div>
      {tab === 'mine' && (
        <div className="draw-row">
          {current ? (
            <>
              <button className="btn ghost small" onClick={() => setDrawing(current.id)}>
                <Icon name="pencil" px={2} /> EDIT {current.name.toUpperCase()}
              </button>
              <button
                className="btn ghost small"
                aria-label="Delete drawing"
                onClick={() => {
                  storeDrawings(drawings.filter((d) => d.id !== current.id));
                  setAvatar({ px: undefined });
                }}
              >
                <Icon name="trash" px={2} />
              </button>
            </>
          ) : (
            <span className="small muted">
              {drawings.length ? 'Tap a drawing to play as it, or draw a new one.' : 'Draw your own character with the pixel editor. Tap NEW!'}
            </span>
          )}
        </div>
      )}
      {drawing && (
        <PixelEditor
          avatar={avatar}
          initial={drawing === 'new' ? null : (drawings.find((d) => d.id === drawing) ?? null)}
          onSave={saveDrawing}
          onClose={() => setDrawing(null)}
        />
      )}

      <div className="name-row">
        <label className="field-label" htmlFor="nick">
          Nickname
        </label>
        <div className="name-input-wrap">
          <input
            id="nick"
            className="field"
            maxLength={NAME_MAX}
            placeholder="Your name"
            autoComplete="off"
            spellCheck={false}
            autoFocus={autoFocusName}
            value={profile.name}
            onChange={(e) => onChange({ ...profile, name: e.target.value.slice(0, NAME_MAX) })}
          />
          <button
            className="btn ghost square"
            title="Surprise me"
            aria-label="Random name and avatar"
            onClick={() => {
              sfx.blip();
              onChange({ name: randomName(), avatar: randomAvatar() });
            }}
          >
            <Icon name="dice" px={3} />
          </button>
        </div>
      </div>
    </div>
  );
}
