import { useState } from 'react';
import { AVATAR_COLORS, AVATAR_HAT_COUNT, AVATAR_KIND_COUNT, NAME_MAX } from '../game/constants';
import type { Profile } from '../lib/profile';
import { randomAvatar, randomName } from '../lib/profile';
import { sfx } from '../lib/sound';
import { Avatar, avatarNames, hatNames } from '../pixel/Avatar';
import { Icon } from '../pixel/Icon';

interface Props {
  profile: Profile;
  onChange: (p: Profile) => void;
  autoFocusName?: boolean;
}

type Tab = 'kind' | 'color' | 'hat';
const wrap = (n: number, max: number) => (n + max) % max;
const COUNTS: Record<Tab, number> = { kind: AVATAR_KIND_COUNT, color: AVATAR_COLORS.length, hat: AVATAR_HAT_COUNT };

export function AvatarEditor({ profile, onChange, autoFocusName }: Props) {
  const { avatar } = profile;
  const [tab, setTab] = useState<Tab>('kind');

  const setAvatar = (patch: Partial<typeof avatar>) => {
    sfx.click();
    onChange({ ...profile, avatar: { ...avatar, ...patch } });
  };
  // the arrows step through whatever the open tab is about
  const step = (dir: 1 | -1) => setAvatar({ [tab]: wrap(avatar[tab] + dir, COUNTS[tab]) } as Partial<typeof avatar>);

  const label =
    tab === 'kind' ? avatarNames[avatar.kind] : tab === 'hat' ? hatNames[avatar.hat] : `Colour ${avatar.color + 1}`;

  return (
    <div className="editor">
      <div className="editor-stage">
        <button className="arrow-btn" aria-label="Previous" onClick={() => step(-1)}>
          <Icon name="chevLeft" px={4} />
        </button>
        <div className="editor-preview" key={`${avatar.kind}-${avatar.color}-${avatar.hat}`}>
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
            ['kind', `CHARACTER ${avatar.kind + 1}/${AVATAR_KIND_COUNT}`],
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
              aria-checked={avatar.kind === i}
              aria-label={avatarNames[i]}
              title={avatarNames[i]}
              className={'pick' + (avatar.kind === i ? ' on' : '')}
              onClick={() => setAvatar({ kind: i })}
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
              {i === 0 ? <Icon name="close" px={2} /> : <Avatar spec={{ kind: avatar.kind, color: avatar.color, hat: i }} size={30} />}
            </button>
          ))}
      </div>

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
