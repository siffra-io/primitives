import { Match, Switch, createSignal, onCleanup } from 'solid-js';
import { Landing } from './landing/Landing.tsx';
import { PressablePage } from './pages/PressablePage.tsx';
import { CanvasPressPage } from './pages/CanvasPressPage.tsx';
import { DragPage } from './pages/DragPage.tsx';
import { LayerPage } from './pages/LayerPage.tsx';
import { PlacementPage } from './pages/PlacementPage.tsx';
import { ListKeysPage } from './pages/ListKeysPage.tsx';
import { SearchFieldPage } from './pages/SearchFieldPage.tsx';
import { TogglePage } from './pages/TogglePage.tsx';
import { ValueRangePage } from './pages/ValueRangePage.tsx';
import { TooltipPage } from './pages/TooltipPage.tsx';
import { AnnouncerPage } from './pages/AnnouncerPage.tsx';
import { MenuPage } from './pages/MenuPage.tsx';
import { TextEditPage } from './pages/TextEditPage.tsx';
import { ComboboxPage } from './pages/ComboboxPage.tsx';

const read = (): string => location.hash.replace(/^#\/?/, '');

/** The landing, and one page per built primitive (hash routes). */
export function App() {
  const [path, setPath] = createSignal(read());
  const follow = (): void => {
    setPath(read());
    if (read() !== 'toys') window.scrollTo(0, 0);
  };
  window.addEventListener('hashchange', follow);
  onCleanup(() => {
    window.removeEventListener('hashchange', follow);
  });

  return (
    <Switch fallback={<Landing />}>
      <Match when={path() === 'toys'}>
        <Landing toys />
      </Match>
      <Match when={path() === 'pressable'}>
        <PressablePage />
      </Match>
      <Match when={path() === 'canvas-press'}>
        <CanvasPressPage />
      </Match>
      <Match when={path() === 'drag'}>
        <DragPage />
      </Match>
      <Match when={path() === 'layer'}>
        <LayerPage />
      </Match>
      <Match when={path() === 'placement'}>
        <PlacementPage />
      </Match>
      <Match when={path() === 'list-keys'}>
        <ListKeysPage />
      </Match>
      <Match when={path() === 'search-field'}>
        <SearchFieldPage />
      </Match>
      <Match when={path() === 'toggle'}>
        <TogglePage />
      </Match>
      <Match when={path() === 'value-range'}>
        <ValueRangePage />
      </Match>
      <Match when={path() === 'tooltip'}>
        <TooltipPage />
      </Match>
      <Match when={path() === 'announcer'}>
        <AnnouncerPage />
      </Match>
      <Match when={path() === 'text-edit'}>
        <TextEditPage />
      </Match>
      <Match when={path() === 'menu'}>
        <MenuPage />
      </Match>
      <Match when={path() === 'combobox'}>
        <ComboboxPage />
      </Match>
    </Switch>
  );
}
