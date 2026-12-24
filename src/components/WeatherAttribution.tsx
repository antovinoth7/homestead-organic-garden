/**
 * WeatherAttribution — the credit line for the forecast figures.
 *
 * Open-Meteo's free terms ask for a link next to its data wherever that is
 * shown, and for a link to the licence. Any screen that puts a forecast figure
 * in front of the farmer carries this line beside it.
 */

import React, { useMemo } from 'react';
import { Linking, StyleProp, Text, View, ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { createStyles } from '@/styles/weatherAttributionStyles';

const OPEN_METEO_URL = 'https://open-meteo.com/';
const LICENCE_URL = 'https://creativecommons.org/licenses/by/4.0/';

interface Props {
  style?: StyleProp<ViewStyle>;
}

/** A phone without a browser cannot open these; the credit still reads. */
const openPage = (url: string): void => {
  Linking.openURL(url).catch(() => undefined);
};
const openProvider = (): void => openPage(OPEN_METEO_URL);
const openLicence = (): void => openPage(LICENCE_URL);

export const WeatherAttribution = React.memo(function WeatherAttribution({
  style,
}: Props): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View style={[styles.row, style]}>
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
