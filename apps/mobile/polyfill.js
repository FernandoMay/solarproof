// Solana client libraries expect Node/browser APIs React Native does not ship.
import { install } from 'react-native-quick-crypto';
import 'react-native-get-random-values';
import 'react-native-polyfill-globals/auto';

install();
