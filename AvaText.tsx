import React from 'react';
import {Text as NativeText, TextInput as NativeTextInput, type TextProps, type TextInputProps} from 'react-native';

import type {AppLanguage} from './AppLanguage';

export const avaFontFamily = 'BYekan';
export const kurdishFontFamily = 'NotoSansArabicAva';
export const AvaTypography = React.createContext<AppLanguage>('en');
const useFontFamily = () => React.useContext(AvaTypography) === 'ckb' ? kurdishFontFamily : avaFontFamily;

export function Text({style, ...props}: TextProps) {
  const fontFamily = useFontFamily();
  const language = React.useContext(AvaTypography);
  const usesWesternNumbers=language!=='fa' && language!=='lrc' && language!=='ckb';
  const hasDigits=React.Children.toArray(props.children).some(value=>
    (typeof value==='number'||typeof value==='string') && /[0-9]/.test(String(value)));
  return <NativeText {...props} style={[{fontFamily:usesWesternNumbers&&hasDigits?'sans-serif':fontFamily},style]} />;
}
// Give labels inside bounded controls the entire inner width. Android can otherwise
// wrap the last Persian word into a line that the intrinsic measurement did not reserve.
const controlTextStyle = {width:'100%' as const,textAlign:'center' as const};
export function ControlLabel({style,textBreakStrategy,...props}:TextProps) {
  return <Text {...props} textBreakStrategy={textBreakStrategy||'simple'} style={[controlTextStyle,style]} />;
}
export const TextInput = React.forwardRef<NativeTextInput, TextInputProps>(({style,...props},ref) => {
  const fontFamily = useFontFamily();
  return <NativeTextInput {...props} ref={ref} style={[{fontFamily},style]} />;
});
TextInput.displayName = 'AvaTextInput';
