import { useEffect, useRef, useState } from 'react';
import './App.css';
import TitleBar from './components/TitleBar/TitleBar';
import NavBar, { TOOL_IDS } from './components/NavBar/NavBar';
import LiveView from './components/LiveView/LiveView';
import ArchiveView from './components/ArchiveView/ArchiveView';
import Toast from './components/Toast/Toast';
import { useToast } from './components/Toast/useToast';
import { readParam, useUrlSync, clearTabParams } from './helpers/urlState';
import { copyImage, saveImage } from './helpers/exportImages';
import GrandCheck from './components/GrandCheck/GrandCheck';
import StatsBanner from './components/StatsBanner/StatsBanner'
import OblongGiant from './components/OblongGiant/OblongGiant';
import DoubletView from './components/DoubletView/DoubletView';
import SpectrogramView from './components/SpectrogramView/SpectrogramView';

// tabs that keep their settings in the link
const URL_TABS = ['live', 'archive', 'spectro', 'doublet'];
const TITLES = { live: 'YGH Monitor', archive: 'YGH Archive', grand: 'YGH Grand Checker', oblong: 'Oblong & Giant', doublet: 'Doublet Thumping', spectro: 'YGH Spectrograms' };
/** YGH Tools: the live monitor and the archive viewer, one shown at a time. */
export default function App() {
  const [tool, setTool] = useState(() => (TOOL_IDS.includes(readParam('tool')) ? readParam('tool') : 'live'));
  const [dark, setDark] = useState(() => readParam('theme') !== 'light');
  const [toast, showToast] = useToast();
  const appRef = useRef(null);
  const [jump, setJump] = useState(null); // { t } from a click on the live plot

  /** Copy the address of this exact view (the URL is kept up to date as settings change). */
  function copyLink() {
    navigator.clipboard.writeText(window.location.href)
      .then(() => showToast('Link copied'), () => showToast('Couldn’t copy the link'));
  }

  function openInArchive(t) {
    setJump({ t });
    setTool('archive');
  }

  useUrlSync('', { tool: tool === 'live' ? null : tool, theme: dark ? null : 'light' });
  // tabs that keep no settings in the link: clear the last tab's
  useEffect(() => { if (!URL_TABS.includes(tool)) clearTabParams(); }, [tool]);

  return (
    <>
      <title>{TITLES[tool] ?? 'YGH Tools'}</title>
      <meta name="description" content="Browse current and past infrasound and seismic data from YGH in the Upper Geyser Basin." />
      <div ref={appRef} className="ygh-app fullScreenApp" data-theme={dark ? 'dark' : 'light'}>
        <TitleBar />
        <StatsBanner/>
        <NavBar
          tool={tool} onTool={setTool}
          dark={dark} onDark={setDark}
          onCopy={() => copyImage(appRef.current, showToast)}
          onSave={() => saveImage(appRef.current, showToast)}
          onCopyLink={copyLink}
        />
        <LiveView active={tool === 'live'} dark={dark} onOpenInArchive={openInArchive} />
        <ArchiveView active={tool === 'archive'} dark={dark} notify={showToast} jumpTo={jump} />
        <GrandCheck active={tool === 'grand'} dark={dark} notify={showToast} />
        <OblongGiant active={tool === 'oblong'} dark={dark} />
        <DoubletView active={tool === 'doublet'} dark={dark} />
        <SpectrogramView active={tool==='spectro'} dark={dark}/>
        <Toast message={toast} />
      </div>
    </>
  );
}
