/**
 * Central icon registry. Uses `expo-symbols`, which renders SF Symbols on iOS
 * and Material Symbols on Android/web — no extra icon dependency required.
 */

import type { AndroidSymbol, SFSymbol } from 'expo-symbols';

export type IconName =
  // Tabs
  | 'home'
  | 'explore'
  | 'trips'
  | 'support'
  | 'profile'
  // Services
  | 'flights'
  | 'hotels'
  | 'homestays'
  | 'trains'
  | 'buses'
  | 'cabs'
  | 'packages'
  | 'more'
  // Actions / chrome
  | 'search'
  | 'searchOff'
  | 'bell'
  | 'back'
  | 'close'
  | 'chevronRight'
  | 'chevronDown'
  | 'chevronLeft'
  | 'plus'
  | 'minus'
  | 'check'
  | 'checkCircle'
  | 'warning'
  | 'error'
  | 'info'
  | 'wifiOff'
  | 'inbox'
  | 'filter'
  | 'calendar'
  | 'clock'
  | 'card'
  | 'star'
  | 'location'
  | 'userPlus'
  | 'users'
  | 'logout'
  | 'settings'
  | 'shield'
  | 'globe'
  | 'phone'
  | 'mail'
  | 'help'
  | 'refresh'
  | 'edit'
  | 'delete'
  | 'share'
  | 'download'
  | 'language'
  | 'darkMode'
  | 'lightMode'
  | 'verified'
  | 'receipt'
  | 'route'
  | 'map'
  | 'compass'
  | 'tag'
  | 'ticket'
  | 'heart'
  | 'heartOutline'
  | 'eye'
  | 'eyeOff'
  | 'sort';

export type IconSpec = {
  ios: SFSymbol;
  android: AndroidSymbol;
  web: AndroidSymbol;
};

export const iconMap: Record<IconName, IconSpec> = {
  home: { ios: 'house.fill', android: 'home', web: 'home' },
  explore: { ios: 'safari.fill', android: 'explore', web: 'explore' },
  trips: { ios: 'suitcase.fill', android: 'luggage', web: 'luggage' },
  support: { ios: 'headphones', android: 'headset', web: 'headset' },
  profile: { ios: 'person.fill', android: 'person', web: 'person' },

  flights: { ios: 'airplane', android: 'flight_takeoff', web: 'flight_takeoff' },
  hotels: { ios: 'bed.double.fill', android: 'hotel', web: 'hotel' },
  homestays: { ios: 'house.lodge.fill', android: 'cottage', web: 'cottage' },
  trains: { ios: 'tram.fill', android: 'train', web: 'train' },
  buses: { ios: 'bus.fill', android: 'directions_bus', web: 'directions_bus' },
  cabs: { ios: 'car.fill', android: 'local_taxi', web: 'local_taxi' },
  packages: { ios: 'shippingbox.fill', android: 'workspaces', web: 'workspaces' },
  more: { ios: 'ellipsis', android: 'apps', web: 'apps' },

  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  searchOff: { ios: 'magnifyingglass', android: 'search_off', web: 'search_off' },
  bell: { ios: 'bell.fill', android: 'notifications', web: 'notifications' },
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  chevronRight: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  chevronDown: { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' },
  chevronLeft: { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' },
  plus: { ios: 'plus', android: 'add', web: 'add' },
  minus: { ios: 'minus', android: 'remove', web: 'remove' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  checkCircle: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
  error: { ios: 'xmark.circle.fill', android: 'error', web: 'error' },
  info: { ios: 'info.circle.fill', android: 'info', web: 'info' },
  wifiOff: { ios: 'wifi.slash', android: 'wifi_off', web: 'wifi_off' },
  inbox: { ios: 'tray', android: 'inbox', web: 'inbox' },
  filter: { ios: 'line.3.horizontal.decrease', android: 'tune', web: 'tune' },
  calendar: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  clock: { ios: 'clock', android: 'schedule', web: 'schedule' },
  card: { ios: 'creditcard', android: 'credit_card', web: 'credit_card' },
  star: { ios: 'star.fill', android: 'star', web: 'star' },
  location: { ios: 'location.fill', android: 'location_on', web: 'location_on' },
  userPlus: { ios: 'person.badge.plus', android: 'person_add', web: 'person_add' },
  users: { ios: 'person.2.fill', android: 'group', web: 'group' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  settings: { ios: 'gear', android: 'settings', web: 'settings' },
  shield: { ios: 'shield.fill', android: 'shield', web: 'shield' },
  globe: { ios: 'globe', android: 'public', web: 'public' },
  phone: { ios: 'phone.fill', android: 'call', web: 'call' },
  mail: { ios: 'envelope.fill', android: 'mail', web: 'mail' },
  help: { ios: 'questionmark.circle.fill', android: 'help', web: 'help' },
  refresh: { ios: 'arrow.clockwise', android: 'refresh', web: 'refresh' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  delete: { ios: 'trash', android: 'delete', web: 'delete' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  download: { ios: 'arrow.down.to.line', android: 'download', web: 'download' },
  language: { ios: 'globe', android: 'language', web: 'language' },
  darkMode: { ios: 'moon.fill', android: 'dark_mode', web: 'dark_mode' },
  lightMode: { ios: 'sun.max.fill', android: 'light_mode', web: 'light_mode' },
  verified: { ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' },
  receipt: { ios: 'doc.text.fill', android: 'receipt_long', web: 'receipt_long' },
  route: { ios: 'point.topleft.down.to.point.bottomright.curvepath', android: 'route', web: 'route' },
  map: { ios: 'map.fill', android: 'map', web: 'map' },
  compass: { ios: 'safari', android: 'explore', web: 'explore' },
  tag: { ios: 'tag.fill', android: 'sell', web: 'sell' },
  ticket: { ios: 'ticket.fill', android: 'confirmation_number', web: 'confirmation_number' },
  heart: { ios: 'heart.fill', android: 'favorite', web: 'favorite' },
  heartOutline: { ios: 'heart', android: 'favorite_border', web: 'favorite_border' },
  sort: { ios: 'arrow.up.arrow.down', android: 'sort', web: 'sort' },
  eye: { ios: 'eye', android: 'visibility', web: 'visibility' },
  eyeOff: { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' },
};
