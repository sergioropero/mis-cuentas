import { paths } from '../../paths';
import { ChoiceChips, type Option } from '../../ui/ChoiceChips';
import { Header } from '../../ui/Header';
import layout from '../../ui/layout.module.css';
import { type Theme, usePreferences } from '../../ui/PreferencesProvider';
import { Screen } from '../../ui/Screen';
import { ConnectionSection } from './ConnectionSection';
import { DisconnectButton } from './DisconnectButton';
import { UsdRateSection } from './UsdRateSection';

const THEME_OPTIONS: Option<Theme>[] = [
  ['dark', 'Oscuro'],
  ['light', 'Claro'],
  ['auto', 'Como el iPhone'],
];

export function SettingsScreen() {
  const { theme, change } = usePreferences();
  return (
    <Screen>
      <Header title="Ajustes" backTo={paths.more} />
      <ConnectionSection />
      <ChoiceChips title="Tema" titleVisible options={THEME_OPTIONS} value={theme} onChange={(value) => change({ theme: value })} />
      <UsdRateSection />
      <div className={layout.footer}>
        <DisconnectButton />
      </div>
    </Screen>
  );
}
