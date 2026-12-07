import {Stack, StackItem} from '@astryxdesign/core/Stack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {IconButton} from '@astryxdesign/core/IconButton';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {Slider} from '@astryxdesign/core/Slider';
import {Icon} from '@astryxdesign/core/Icon';
import {Banner} from '@astryxdesign/core/Banner';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Item} from '@astryxdesign/core/Item';
import {Kbd} from '@astryxdesign/core/Kbd';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {Exploded} from '@lucasmarkes/hairline/react';
import {
  ArrowPathIcon,
  ClipboardDocumentIcon,
  CubeTransparentIcon,
  FilmIcon,
  FolderOpenIcon,
  HandRaisedIcon,
  PauseIcon,
  PlayIcon,
  Squares2X2Icon,
  StarIcon,
  ViewfinderCircleIcon,
} from '@heroicons/react/24/outline';
import {StarIcon as StarSolidIcon} from '@heroicons/react/24/solid';
import type {AnimState, ModelInfo} from '../lib/viewer';
import type {FileEntry} from '../lib/types';
import {formatClock, formatCount, formatDimension, formatSize} from '../lib/format';
import {useT} from '../lib/i18n';
import {baseName, parentOf} from '../lib/path';

export type ModelState = {file: FileEntry; status: 'loading'} | {file: FileEntry; status: 'error'; message: string} | {file: FileEntry; status: 'ready'; info: ModelInfo};

type Props = {
  model: ModelState | null;
  anim: AnimState;
  canvasRef: React.RefCallback<HTMLCanvasElement>;
  wireframe: boolean;
  grid: boolean;
  autoRotate: boolean;
  isFavorite: boolean;
  onWireframe: (on: boolean) => void;
  onGrid: (on: boolean) => void;
  onAutoRotate: (on: boolean) => void;
  onFrame: () => void;
  onFavorite: () => void;
  onReveal: () => void;
  onCopy: () => void;
  onClip: (index: number) => void;
  onPlay: (on: boolean) => void;
  onSeek: (time: number) => void;
};

export function ViewerPanel(props: Props) {
  const {model, anim} = props;
  const t = useT();
  const file = model?.file ?? null;
  const info = model?.status === 'ready' ? model.info : null;
  const folder = file ? parentOf(file.path) : null;
  const meta = file ? [folder ? baseName(folder) : null, file.ext.toUpperCase(), formatSize(file.size)].filter(Boolean).join(', ') : '';

  return (
    <Stack direction="vertical" gap={4} padding={5}>
      {file ? (
        <Stack direction="horizontal" gap={2} vAlign="start">
          <Stack direction="vertical" gap={1} className="app-shrink">
            <Heading level={2} maxLines={2} wordBreak="break-word">
              {file.name}
            </Heading>
            <Text type="supporting" color="secondary" maxLines={1} hasTabularNumbers>
              {meta}
            </Text>
          </Stack>
          <Stack direction="horizontal" gap={1}>
            <IconButton label={t.reveal} tooltip={t.reveal} icon={<Icon icon={FolderOpenIcon} />} variant="ghost" size="sm" onClick={props.onReveal} />
            <IconButton label={t.copyPath} tooltip={t.copyPath} icon={<Icon icon={ClipboardDocumentIcon} />} variant="ghost" size="sm" onClick={props.onCopy} />
          </Stack>
        </Stack>
      ) : null}

      {/* Płótno jest zawsze w drzewie: podgląd żyje przez całą sesję, a ukrywamy go tylko bez modelu. */}
      <Stack direction="vertical" className={file && model?.status !== 'error' ? 'app-viewport' : 'app-viewport app-hidden'} >
        <canvas
          ref={props.canvasRef}
          className="app-canvas3d"
          tabIndex={-1}
          role="img"
          aria-label={file ? t.canvas(file.name) : t.canvasEmpty}
        />
        {model?.status === 'loading' && (
          <Stack hAlign="center" vAlign="center" className="app-viewport-overlay">
            <Spinner label={t.loadingModel} />
          </Stack>
        )}
      </Stack>

      {!file && <EmptyViewer />}

      {file && model?.status !== 'error' && (
        <Stack direction="horizontal" gap={1} vAlign="center">
          <ToggleButton
            label={t.floor}
            isIconOnly
            isPressed={props.grid}
            onPressedChange={props.onGrid}
            icon={<Icon icon={Squares2X2Icon} />}
            pressedIcon={<Icon icon={Squares2X2Icon} color="primary" />}
          />
          <ToggleButton
            label={t.wireframe}
            isIconOnly
            isPressed={props.wireframe}
            onPressedChange={props.onWireframe}
            icon={<Icon icon={CubeTransparentIcon} />}
            pressedIcon={<Icon icon={CubeTransparentIcon} color="primary" />}
          />
          <ToggleButton
            label={t.autoRotate}
            isIconOnly
            isPressed={props.autoRotate}
            onPressedChange={props.onAutoRotate}
            icon={<Icon icon={ArrowPathIcon} />}
            pressedIcon={<Icon icon={ArrowPathIcon} color="primary" />}
          />
          <IconButton label={t.frame} tooltip={t.frame} icon={<Icon icon={ViewfinderCircleIcon} />} variant="ghost" onClick={props.onFrame} />
          <StackItem size="fill" />
          <ToggleButton
            label={t.favorite}
            isIconOnly
            isPressed={props.isFavorite}
            onPressedChange={props.onFavorite}
            icon={<Icon icon={StarIcon} />}
            pressedIcon={<Icon icon={StarSolidIcon} color="primary" />}
          />
        </Stack>
      )}

      {model?.status === 'error' && <Banner status="error" title={t.openError} description={model.message} />}
      {info && info.missing.length > 0 && (
        <Banner
          status="warning"
          title={t.missingTitle(info.missing.length)}
          description={t.missingText(`${info.missing.slice(0, 6).join(', ')}${info.missing.length > 6 ? '…' : ''}`)}
        />
      )}
      {info && !info.hasMesh && (
        <Banner
          status="info"
          title={info.bones ? t.skeletonTitle : t.emptyModelTitle}
          description={info.bones ? t.skeletonText : t.emptyModelText}
        />
      )}

      {info && info.clips.length > 0 && <Animations clips={info.clips} anim={anim} onClip={props.onClip} onPlay={props.onPlay} onSeek={props.onSeek} />}

      {info && (
        <MetadataList title={<Heading level={3}>{t.details}</Heading>} label={{width: 120}}>
          <MetadataListItem label={t.triangles}>{formatCount(info.triangles)}</MetadataListItem>
          <MetadataListItem label={t.vertices}>{formatCount(info.vertices)}</MetadataListItem>
          <MetadataListItem label={t.meshes}>{formatCount(info.meshes)}</MetadataListItem>
          <MetadataListItem label={t.materials}>{formatCount(info.materials)}</MetadataListItem>
          <MetadataListItem label={t.textures}>{formatCount(info.textures)}</MetadataListItem>
          {info.bones > 0 && <MetadataListItem label={t.bones}>{formatCount(info.bones)}</MetadataListItem>}
          <MetadataListItem label={t.dimensions}>{formatDimension(info.size)}</MetadataListItem>
        </MetadataList>
      )}

      {file && (
        <Stack
          direction="horizontal"
          gap={2}
          vAlign="center"
          padding={3}
          className="app-dragsource"
          draggable
          tabIndex={0}
          aria-label={t.dragLabel(file.name)}
          onDragStart={(e: React.DragEvent) => {
            e.preventDefault();
            window.host.startDrag(file.path);
          }}
        >
          <Icon icon={HandRaisedIcon} size="sm" color="secondary" />
          <Text type="supporting" color="secondary">
            {t.dragHint}
          </Text>
        </Stack>
      )}
    </Stack>
  );
}

function Animations({clips, anim, onClip, onPlay, onSeek}: {clips: ModelInfo['clips']; anim: AnimState; onClip: (i: number) => void; onPlay: (on: boolean) => void; onSeek: (t: number) => void}) {
  const t = useT();
  return (
    <Stack direction="vertical" gap={2}>
      <Stack direction="horizontal" hAlign="between" vAlign="center">
        <Heading level={3}>{t.animations}</Heading>
        <Text type="supporting" color="secondary">
          {t.animationCount(clips.length)}
        </Text>
      </Stack>
      <Stack direction="horizontal" gap={3} vAlign="center">
        <Button
          label={anim.isPlaying ? t.pause : t.play}
          variant="primary"
          size="sm"
          icon={<Icon icon={anim.isPlaying ? PauseIcon : PlayIcon} />}
          onClick={() => onPlay(!anim.isPlaying)}
          width={104}
        />
        <StackItem size="fill">
          <Slider
            label={t.animationTime}
            isLabelHidden
            min={0}
            max={Math.max(1, Math.round(anim.duration * 100))}
            value={Math.round(anim.time * 100)}
            valueDisplay="none"
            onChange={(v: number) => onSeek(v / 100)}
            width="100%"
          />
        </StackItem>
        <Text type="supporting" hasTabularNumbers color={anim.isPlaying ? 'primary' : 'secondary'}>
          {formatClock(anim.time)}
        </Text>
      </Stack>
      <Stack as="ul" direction="vertical" className="app-list app-clips" aria-label={t.animationList}>
        {clips.map((clip, i) => (
          <Stack as="li" direction="vertical" key={i}>
            <Item
              label={clip.name}
              labelLines={1}
              density="compact"
              isSelected={i === anim.clip}
              startContent={<Icon icon={FilmIcon} size="sm" color={i === anim.clip ? 'orange' : 'secondary'} />}
              endContent={
                <Text type="supporting" color="secondary" hasTabularNumbers>
                  {formatClock(clip.duration)}
                </Text>
              }
              onClick={() => onClip(i)}
            />
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}

function EmptyViewer() {
  const t = useT();
  return (
    <Stack direction="vertical" gap={4}>
      <Exploded intensity={0.4} aria-label={t.emptyViewerFigure} />
      <Stack direction="vertical" gap={2}>
        <Heading level={2}>{t.emptyViewerTitle}</Heading>
        <Text color="secondary">{t.emptyViewerText}</Text>
      </Stack>
      <Stack direction="vertical" gap={2}>
        <ShortcutRow keys="↑ ↓" text={t.shortcutPrevNext} />
        <ShortcutRow keys="← →" text={t.shortcutRotate} />
        <ShortcutRow keys={t.spaceKey} text={t.shortcutPlay} />
        <ShortcutRow keys="Enter" text={t.shortcutOpen} />
        <ShortcutRow keys="Backspace" text={t.shortcutUp} />
        <ShortcutRow keys="F" text={t.shortcutFavorite} />
      </Stack>
    </Stack>
  );
}

function ShortcutRow({keys, text}: {keys: string; text: string}) {
  return (
    <Stack direction="horizontal" gap={3} vAlign="center">
      <Stack direction="horizontal" width={88}>
        <Kbd keys={keys} />
      </Stack>
      <Text type="supporting" color="secondary">
        {text}
      </Text>
    </Stack>
  );
}
