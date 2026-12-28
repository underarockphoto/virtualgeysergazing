import { useEffect, useRef, useState } from 'react';
import './App.css';
import TitleBar from './components/TitleBar/TitleBar';
import NavBar, { TOOL_IDS } from './components/NavBar/NavBar';
import LiveView from './components/LiveView/LiveView';
import ArchiveView from './components/ArchiveView/ArchiveView';
import Toast from './components/Toast/Toast';
import { useToast } from './components/Toast/useToast';
import { readParam, useUrlSync, clearTabParams } from './helpers/urlState';
import { copyImage, saveImage, shareOrSaveImage, activePlots } from './helpers/exportImages';
import { useLayout, setLayoutPref } from './helpers/useIsPhone';
import { useYghStatus, useStatusProbe, setTabIcon } from './helpers/yghStatus';
import PhoneHeader from './components/Phone/PhoneHeader';
import TabBar from './components/Phone/TabBar';
import VersionNotes from './components/TitleBar/VersionNotes';
import phoneStyles from './components/Phone/Phone.module.css';
import GrandCheck from './components/GrandCheck/GrandCheck';
import StatsBanner from './components/StatsBanner/StatsBanner'
import OblongGiant from './components/OblongGiant/OblongGiant';
import DoubletView from './components/DoubletView/DoubletView';
import SpectrogramView from './components/SpectrogramView/SpectrogramView';

// tabs that keep their settings in the link
const URL_TABS = ['live', 'archive', 'spectro', 'doublet'];
// the phone header's title for each tab
const PHONE_TITLES = { live: 'Live', archive: 'Archive', grand: 'Grand Checker', oblong: 'Oblong & Giant', doublet: 'Doublet Pool', spectro: 'Spectrograms' };
const TITLES = { live: 'Infrasound Live', archive: 'Infrasound Archive', grand: 'YGH Grand Checker', oblong: 'Oblong & Giant', doublet: 'Doublet Thumping', spectro: 'YGH Spectrograms' };
/** YGH Tools: the live monitor and the archive viewer, one shown at a time. */
export default function App() {
  const [tool, setTool] = useState(() => (TOOL_IDS.includes(readParam('tool')) ? readParam('tool') : 'live'));
  const [dark, setDark] = useState(() => readParam('theme') !== 'light');
  const [toast, showToast] = useToast();
  const appRef = useRef(null);
  const [jump, setJump] = useState(null); // { t, sta, ss } from a click on the live plot
  const { layout, tabletCapable } = useLayout();
  const phone = layout !== 'desktop'; // the touch layout: phones, and tablets unless they picked the desktop one
  const [notes, setNotes] = useState(false); // phone: the update list, from More

  // YGH's status: the live tab reports its downloads; on other tabs a small check runs every minute
  useStatusProbe(tool !== 'live');
  const status = useYghStatus();
  useEffect(() => { setTabIcon(status.level); }, [status.level]);

  const share = {
    onSave: () => shareOrSaveImage(activePlots(), showToast),
    onCopyImage: () => copyImage(activePlots(), showToast),
    onCopyLink: () => copyLink(),
  };

  /** Copy the address of this exact view (the URL is kept up to date as settings change). */
  function copyLink() {
    navigator.clipboard.writeText(window.location.href)
      .then(() => showToast('Link copied'), () => showToast('Couldn’t copy the link'));
  }

  // a click on the live plot: the archive at that moment, with the live tab's station and sources
  function openInArchive(t, sta, ss, src) {
    setJump({ t, sta, ss, ...src, at: Date.now() });
    setTool('archive');
  }

  useUrlSync('', { tool: tool === 'live' ? null : tool, theme: dark ? null : 'light' });
  // tabs that keep no settings in the link: clear the last tab's
  useEffect(() => { if (!URL_TABS.includes(tool)) clearTabParams(); }, [tool]);

  return (
    <>
      <title>{TITLES[tool] ?? 'YGH Tools'}</title>
      <meta name="description" content="Browse current and past infrasound and seismic data from YGH in the Upper Geyser Basin." />
      <div ref={appRef} className="ygh-app fullScreenApp" data-theme={dark ? 'dark' : 'light'} data-layout={phone ? 'touch' : 'desktop'} data-device={layout}>
        {phone ? (
          <PhoneHeader title={PHONE_TITLES[tool]} dark={dark} onDark={setDark} share={share} />
        ) : (
          <>
            <TitleBar />
            <StatsBanner/>
            <NavBar
              tool={tool} onTool={setTool}
              dark={dark} onDark={setDark}
              onCopy={() => copyImage(appRef.current, showToast)}
              onSave={() => saveImage(appRef.current, showToast)}
              onCopyLink={copyLink}
              onTouchLayout={tabletCapable ? () => setLayoutPref(null) : null}
            />
          </>
        )}
        <LiveView active={tool === 'live'} dark={dark} onOpenInArchive={openInArchive} />
        <ArchiveView active={tool === 'archive'} dark={dark} notify={showToast} jumpTo={jump} onBackToLive={() => setTool('live')} />
        <GrandCheck active={tool === 'grand'} dark={dark} notify={showToast} />
        <OblongGiant active={tool === 'oblong'} dark={dark} />
        <DoubletView active={tool === 'doublet'} dark={dark} />
        <SpectrogramView active={tool==='spectro'} dark={dark}/>
        {phone && (
          <>
            <div className={phoneStyles.tabSpacer} />
            <TabBar tool={tool} onTool={setTool} onUpdates={() => setNotes(true)} onDesktop={layout === 'tablet' ? () => setLayoutPref('desktop') : null} />
            <VersionNotes open={notes} onClose={() => setNotes(false)} />
          </>
        )}
        <Toast message={toast} />
      </div>
    </>
  );
}
