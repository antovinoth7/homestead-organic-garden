/**
 * WeatherAttribution — the credit line for the forecast figures.
 *
 * Open-Meteo's free terms ask for a link next to its data, and for a link to
 * the licence. The forecast sheet and the Care Plan's rain banners carry this
 * line. Today leaves it out on purpose: the temperatures on each plot card open
 * the sheet, so the credit is one tap away.
 */

import React, { useMemo } from 'react';
import { Linking, Text, View } from 'react-native';
import { useTheme } from '@/theme';
import { createStyles } from '@/styles/weatherAttributionStyles';

const OPEN_METEO_URL = 'https://open-meteo.com/';
const LICENCE_URL = 'https://creativecommons.org/licenses/by/4.0/';

/** A phone without a browser cannot open these; the credit still reads. */
const openPage = (url: string): void => {
  Linking.openURL(url).catch(() => undefined);
};
const openProvider = (): void => openPage(OPEN_METEO_URL);
const openLicence = (): void => openPage(LICENCE_URL);

export const WeatherAttribution = React.memo(function WeatherAttribution(): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={styles.row}>
      <Text
        style={styles.link}
        onPress={openProvider}
        accessibilityRole="link"
        accessibilityLabel="Weather data by Open-Meteo"
      >
        Weather data by Open-Meteo
      </Text>
      <Text style={styles.separator}>·</Text>
      <Text
        style={styles.link}
        onPress={openLicence}
        accessibilityRole="link"
        accessibilityLabel="Licence: CC BY 4.0"
      >
        CC BY 4.0
      </Text>
    </View>
  );
});
