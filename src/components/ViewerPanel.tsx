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
import {formatClock, formatCount, formatDimension, formatSize, plural} from '../lib/format';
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
            <IconButton label="Pokaż w folderze" tooltip="Pokaż w folderze" icon={<Icon icon={FolderOpenIcon} />} variant="ghost" size="sm" onClick={props.onReveal} />
            <IconButton label="Kopiuj ścieżkę" tooltip="Kopiuj ścieżkę" icon={<Icon icon={ClipboardDocumentIcon} />} variant="ghost" size="sm" onClick={props.onCopy} />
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
          aria-label={file ? `Podgląd 3D: ${file.name}. Przeciągnij, żeby obrócić, kółko przybliża.` : 'Podgląd 3D'}
        />
        {model?.status === 'loading' && (
          <Stack hAlign="center" vAlign="center" className="app-viewport-overlay">
            <Spinner label="Wczytywanie modelu" />
          </Stack>
        )}
      </Stack>

      {!file && <EmptyViewer />}

      {file && model?.status !== 'error' && (
        <Stack direction="horizontal" gap={1} vAlign="center">
          <ToggleButton
            label="Podłoga (G)"
            isIconOnly
            isPressed={props.grid}
            onPressedChange={props.onGrid}
            icon={<Icon icon={Squares2X2Icon} />}
            pressedIcon={<Icon icon={Squares2X2Icon} color="primary" />}
          />
          <ToggleButton
            label="Siatka modelu (W)"
            isIconOnly
            isPressed={props.wireframe}
            onPressedChange={props.onWireframe}
            icon={<Icon icon={CubeTransparentIcon} />}
            pressedIcon={<Icon icon={CubeTransparentIcon} color="primary" />}
          />
          <ToggleButton
            label="Obracaj powoli (R)"
            isIconOnly
            isPressed={props.autoRotate}
            onPressedChange={props.onAutoRotate}
            icon={<Icon icon={ArrowPathIcon} />}
            pressedIcon={<Icon icon={ArrowPathIcon} color="primary" />}
          />
          <IconButton label="Wyśrodkuj widok (C)" tooltip="Wyśrodkuj widok (C)" icon={<Icon icon={ViewfinderCircleIcon} />} variant="ghost" onClick={props.onFrame} />
          <StackItem size="fill" />
          <ToggleButton
            label="Ulubiony (F)"
            isIconOnly
            isPressed={props.isFavorite}
            onPressedChange={props.onFavorite}
            icon={<Icon icon={StarIcon} />}
            pressedIcon={<Icon icon={StarSolidIcon} color="primary" />}
          />
        </Stack>
      )}

      {model?.status === 'error' && <Banner status="error" title="Nie można otworzyć modelu" description={model.message} />}
      {info && info.missing.length > 0 && (
        <Banner
          status="warning"
          title={`Brakuje ${info.missing.length} ${plural(info.missing.length, 'pliku', 'plików', 'plików')}`}
          description={`Model wskazuje pliki, których nie ma w paczce ani obok niej: ${info.missing.slice(0, 6).join(', ')}${info.missing.length > 6 ? '…' : ''}`}
        />
      )}
      {info && !info.hasMesh && (
        <Banner
          status="info"
          title={info.bones ? 'Sam szkielet z animacją' : 'Pusty model'}
          description={info.bones ? 'Ten plik nie ma siatki, tylko kości. Takie pliki zwykle dokłada się do postaci jako animację.' : 'W pliku nie ma żadnej siatki do pokazania.'}
        />
      )}

      {info && info.clips.length > 0 && <Animations clips={info.clips} anim={anim} onClip={props.onClip} onPlay={props.onPlay} onSeek={props.onSeek} />}

      {info && (
        <MetadataList title={<Heading level={3}>Szczegóły</Heading>} label={{width: 120}}>
          <MetadataListItem label="Trójkąty">{formatCount(info.triangles)}</MetadataListItem>
          <MetadataListItem label="Wierzchołki">{formatCount(info.vertices)}</MetadataListItem>
          <MetadataListItem label="Siatki">{formatCount(info.meshes)}</MetadataListItem>
          <MetadataListItem label="Materiały">{formatCount(info.materials)}</MetadataListItem>
          <MetadataListItem label="Tekstury">{formatCount(info.textures)}</MetadataListItem>
          {info.bones > 0 && <MetadataListItem label="Kości">{formatCount(info.bones)}</MetadataListItem>}
          <MetadataListItem label="Wymiary">{formatDimension(info.size)}</MetadataListItem>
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
          aria-label={`Przeciągnij ${file.name} do projektu`}
          onDragStart={(e: React.DragEvent) => {
            e.preventDefault();
            window.host.startDrag(file.path);
          }}
        >
          <Icon icon={HandRaisedIcon} size="sm" color="secondary" />
          <Text type="supporting" color="secondary">
            Przeciągnij stąd do silnika gry, Blendera albo folderu
          </Text>
        </Stack>
      )}
    </Stack>
  );
}

function Animations({clips, anim, onClip, onPlay, onSeek}: {clips: ModelInfo['clips']; anim: AnimState; onClip: (i: number) => void; onPlay: (on: boolean) => void; onSeek: (t: number) => void}) {
  return (
    <Stack direction="vertical" gap={2}>
      <Stack direction="horizontal" hAlign="between" vAlign="center">
        <Heading level={3}>Animacje</Heading>
        <Text type="supporting" color="secondary">
          {clips.length} {plural(clips.length, 'animacja', 'animacje', 'animacji')}
        </Text>
      </Stack>
      <Stack direction="horizontal" gap={3} vAlign="center">
        <Button
          label={anim.isPlaying ? 'Pauza' : 'Odtwórz'}
          variant="primary"
          size="sm"
          icon={<Icon icon={anim.isPlaying ? PauseIcon : PlayIcon} />}
          onClick={() => onPlay(!anim.isPlaying)}
          width={104}
        />
        <StackItem size="fill">
          <Slider
            label="Czas animacji"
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
      <Stack as="ul" direction="vertical" className="app-list app-clips" aria-label="Lista animacji">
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
  return (
    <Stack direction="vertical" gap={4}>
      <Exploded intensity={0.4} aria-label="Model rozłożony na części czeka na pierwszy plik" />
      <Stack direction="vertical" gap={2}>
        <Heading level={2}>Nic jeszcze nie oglądasz</Heading>
        <Text color="secondary">Kliknij model na liście albo zaznacz go strzałkami. Każdy zaznaczony model od razu pojawia się tutaj.</Text>
      </Stack>
      <Stack direction="vertical" gap={2}>
        <ShortcutRow keys="↑ ↓" text="poprzedni i następny model" />
        <ShortcutRow keys="← →" text="obróć widok" />
        <ShortcutRow keys="Space" text="odtwarzaj lub pauzuj animację" />
        <ShortcutRow keys="Enter" text="otwórz folder lub dokument" />
        <ShortcutRow keys="Backspace" text="folder wyżej" />
        <ShortcutRow keys="F" text="dodaj do ulubionych" />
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
