import { uiRich } from '../i18n/ui';
/** How to get speech recognition working on an iPhone or iPad. */
export function AppleSpeechSteps() {
  return (
    <>
      {uiRich('appleSpeechHelp.inSafariTurnOnDictation', {}, [
        <strong>{null}</strong>,
        <strong>{null}</strong>,
        <strong>{null}</strong>,
        <strong>{null}</strong>,
        <strong>{null}</strong>,
      ])}
    </>
  );
}
