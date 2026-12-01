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

const wrap = (n: number, max: number) => (n + max) % max;

export function AvatarEditor({ profile, onChange, autoFocusName }: Props) {
  const { avatar } = profile;
  const setAvatar = (patch: Partial<typeof avatar>) => {
    sfx.click();
    onChange({ ...profile, avatar: { ...avatar, ...patch } });
  };

  return (
    <div className="editor">
      <div className="editor-stage">
        <button
          className="arrow-btn"
          aria-label="Previous character"
          onClick={() => setAvatar({ kind: wrap(avatar.kind - 1, AVATAR_KIND_COUNT) })}
        >
          <Icon name="chevLeft" px={4} />
        </button>
        <div className="editor-preview" key={`${avatar.kind}-${avatar.color}-${avatar.hat}`}>
          <Avatar spec={avatar} size={112} className="pop-in" />
          <div className="editor-shadow" />
        </div>
        <button
          className="arrow-btn"
          aria-label="Next character"
          onClick={() => setAvatar({ kind: wrap(avatar.kind + 1, AVATAR_KIND_COUNT) })}
        >
          <Icon name="chevRight" px={4} />
        </button>
      </div>
      <div className="editor-kind pixel">{avatarNames[avatar.kind]}</div>

      <div className="swatches" role="radiogroup" aria-label="Colour">
        {AVATAR_COLORS.map((c, i) => (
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
      </div>

      <div className="hat-row" role="radiogroup" aria-label="Hat">
        {Array.from({ length: AVATAR_HAT_COUNT }, (_, i) => (
          <button
            key={i}
            role="radio"
            aria-checked={avatar.hat === i}
            title={hatNames[i]}
            aria-label={hatNames[i]}
            className={'hat-btn' + (avatar.hat === i ? ' on' : '')}
            onClick={() => setAvatar({ hat: i })}
          >
            {i === 0 ? <Icon name="close" px={2} /> : <Avatar spec={{ kind: avatar.kind, color: avatar.color, hat: i }} size={26} />}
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
