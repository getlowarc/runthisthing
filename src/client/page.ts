// The header, sidebar and small helpers every page shares. Icons are from tabler/tabler-icons (MIT)

import { isMenuOpen, withMenu } from "./menu.ts";
import { drawNick } from "../effects.ts";
import { api, call, showing } from "./account/account.ts";
import { ago as words } from "./ago.ts";
import { clearToasts, formatNotes, noteRow, watchNotes } from "./notes.ts";
import { profileOf } from "./people/bond.ts";
import { goTo, send } from "./send.ts";
import { tell } from "./tell.ts";
import { changed, here } from "./visit.ts";

document.body.insertAdjacentHTML("afterbegin", `<p id="said" role="status"></p><svg style="display: none">
  <symbol id="world" viewBox="0 0 24 24"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0"/><path d="M3.6 9h16.8"/><path d="M3.6 15h16.8"/><path d="M11.5 3a17 17 0 0 0 0 18"/><path d="M12.5 3a17 17 0 0 1 0 18"/></symbol>
  <symbol id="download" viewBox="0 0 24 24"><path stroke="none" d="M0 0h24v24H0z" fill="none" /><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2" /><path d="M7 11l5 5l5 -5" /><path d="M12 4l0 12" /></symbol>
  <symbol id="moon" viewBox="0 0 24 24"><path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454l0 .008"/></symbol>
  <symbol id="diamond" viewBox="0 0 24 24"><path d="M6 5h12l3 5l-8.5 9.5a.7 .7 0 0 1 -1 0l-8.5 -9.5l3 -5"/><path d="M10 12l-2 -2.2l.6 -1"/></symbol>
  <symbol id="c" viewBox="0 0 24 24"><path d="M19.875 6.27a2.225 2.225 0 0 1 1.125 1.948v7.284c0 .809 -.443 1.555 -1.158 1.948l-6.75 4.27a2.269 2.269 0 0 1 -2.184 0l-6.75 -4.27a2.225 2.225 0 0 1 -1.158 -1.948v-7.285c0 -.809 .443 -1.554 1.158 -1.947l6.75 -3.98a2.33 2.33 0 0 1 2.25 0l6.75 3.98h-.033"/><path d="M14 10a2 2 0 1 0 -4 0v4a2 2 0 1 0 4 0"/></symbol>
  <symbol id="cpp" viewBox="0 0 24 24"><path d="M18 12h4"/><path d="M20 10v4"/><path d="M11 12h4"/><path d="M13 10v4"/><path d="M9 9a3 3 0 0 0 -3 -3h-.5a3.5 3.5 0 0 0 -3.5 3.5v5a3.5 3.5 0 0 0 3.5 3.5h.5a3 3 0 0 0 3 -3"/></symbol>
  <symbol id="csharp" viewBox="0 0 24 24"><path d="M10 9a3 3 0 0 0 -3 -3h-.5a3.5 3.5 0 0 0 -3.5 3.5v5a3.5 3.5 0 0 0 3.5 3.5h.5a3 3 0 0 0 3 -3"/><path d="M16 7l-1 10"/><path d="M20 7l-1 10"/><path d="M14 10h7.5"/><path d="M21 14h-7.5"/></symbol>
  <symbol id="flame" viewBox="0 0 24 24"><path d="M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.294 -2.333 5.588c0 3.704 3.134 6.706 7 6.706c3.866 0 7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235" /></symbol>
  <symbol id="asterisk" viewBox="0 0 24 24"><path d="M12 12l8 -4.5"/><path d="M12 12v9"/><path d="M12 12l-8 -4.5"/><path d="M12 12l8 4.5"/><path d="M12 3v9"/><path d="M12 12l-8 4.5"/></symbol>
  <symbol id="blocks" viewBox="0 0 24 24"><path d="M14 4a1 1 0 0 1 1 -1h5a1 1 0 0 1 1 1v5a1 1 0 0 1 -1 1h-5a1 1 0 0 1 -1 -1l0 -5"/><path d="M3 14h12a2 2 0 0 1 2 2v3a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-10a2 2 0 0 1 2 -2h3a2 2 0 0 1 2 2v12"/></symbol>
  <symbol id="database" viewBox="0 0 24 24"><path d="M4 6a8 3 0 1 0 16 0a8 3 0 1 0 -16 0"/><path d="M4 6v6a8 3 0 0 0 16 0v-6"/><path d="M4 12v6a8 3 0 0 0 16 0v-6"/></symbol>
  <symbol id="python" viewBox="0 0 24 24"><path d="M12 9h-7a2 2 0 0 0 -2 2v4a2 2 0 0 0 2 2h3"/><path d="M12 15h7a2 2 0 0 0 2 -2v-4a2 2 0 0 0 -2 -2h-3"/><path d="M8 9v-4a2 2 0 0 1 2 -2h4a2 2 0 0 1 2 2v5a2 2 0 0 1 -2 2h-4a2 2 0 0 0 -2 2v5a2 2 0 0 0 2 2h4a2 2 0 0 0 2 -2v-4"/><path d="M11 6l0 .01"/><path d="M13 18l0 .01"/></symbol>
  <symbol id="palette" viewBox="0 0 24 24"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M12 21a9 9 0 0 1 0 -18c4.97 0 9 3.582 9 8c0 1.06 -.474 2.078 -1.318 2.828c-.844 .75 -1.989 1.172 -3.182 1.172h-2.5a2 2 0 0 0 -1 3.75a1.3 1.3 0 0 1 -1 2.25"/><path d="M7.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M11.5 7.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M15.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/></symbol>
  <symbol id="player-play" viewBox="0 0 24 24"><path d="M7 4v16l13 -8l-13 -8"/></symbol>
  <symbol id="git-pull-request" viewBox="0 0 24 24"><path d="M4 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M4 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M16 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M6 8l0 8"/><path d="M11 6h5a2 2 0 0 1 2 2v8"/><path d="M14 9l-3 -3l3 -3"/></symbol>
  <symbol id="git-fork" viewBox="0 0 24 24"><path d="M10 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M5 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M15 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/><path d="M7 8v2a2 2 0 0 0 2 2h6a2 2 0 0 0 2 -2v-2"/><path d="M12 12l0 4"/></symbol>
  <symbol id="thumb-up" viewBox="0 0 24 24"><path d="M7 11v8a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1v-7a1 1 0 0 1 1 -1h3a4 4 0 0 0 4 -4v-1a2 2 0 0 1 4 0v5h3a2 2 0 0 1 2 2l-1 5a2 3 0 0 1 -2 2h-7a3 3 0 0 1 -3 -3"/></symbol>
  <symbol id="users" viewBox="0 0 24 24"><path d="M5 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/><path d="M3 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/><path d="M21 21v-2a4 4 0 0 0 -3 -3.85"/></symbol>
  <symbol id="search" viewBox="0 0 24 24"><path d="M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0"/><path d="M21 21l-6 -6"/></symbol>
  <symbol id="plus" viewBox="0 0 24 24"><path d="M12 5l0 14"/><path d="M5 12l14 0"/></symbol>
  <symbol id="bell" viewBox="0 0 24 24"><path d="M10 5a2 2 0 1 1 4 0a7 7 0 0 1 4 6v3a4 4 0 0 0 2 3h-16a4 4 0 0 0 2 -3v-3a7 7 0 0 1 4 -6"/><path d="M9 17v1a3 3 0 0 0 6 0v-1"/></symbol>
  <symbol id="school" viewBox="0 0 24 24"><path d="M22 9l-10 -4l-10 4l10 4l10 -4v6"/><path d="M6 10.6v5.4a6 3 0 0 0 12 0v-5.4"/></symbol>
  <symbol id="news" viewBox="0 0 24 24"><path d="M16 6h3a1 1 0 0 1 1 1v11a2 2 0 0 1 -4 0v-13a1 1 0 0 0 -1 -1h-10a1 1 0 0 0 -1 1v12a3 3 0 0 0 3 3h11"/><path d="M8 8l4 0"/><path d="M8 12l4 0"/><path d="M8 16l4 0"/></symbol>
  <symbol id="world" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0"/><path d="M3.6 9h16.8"/><path d="M3.6 15h16.8"/><path d="M11.5 3a17 17 0 0 0 0 18"/><path d="M12.5 3a17 17 0 0 1 0 18"/></symbol>
  <symbol id="x" viewBox="0 0 24 24"><path d="M18 6l-12 12"/><path d="M6 6l12 12"/></symbol>
  <symbol id="pencil" viewBox="0 0 24 24"><path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4"/><path d="M13.5 6.5l4 4"/></symbol>
  <symbol id="trash" viewBox="0 0 24 24"><path d="M4 7l16 0"/><path d="M10 11l0 6"/><path d="M14 11l0 6"/><path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12"/><path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3"/></symbol>
  <symbol id="circle-x" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"/><path d="M10 10l4 4m0 -4l-4 4"/></symbol>
  <symbol id="alert-triangle" viewBox="0 0 24 24"><path d="M12 9v4"/><path d="M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0"/><path d="M12 16h.01"/></symbol>
  <symbol id="info-circle" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0"/><path d="M12 9h.01"/><path d="M11 12h1v4h1"/></symbol>
  <symbol id="check" viewBox="0 0 24 24"><path d="M5 12l5 5l10 -10"/></symbol>
  <symbol id="help-circle" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0"/><path d="M12 16v.01"/><path d="M12 13a2 2 0 0 0 .914 -3.782a1.98 1.98 0 0 0 -2.414 .483"/></symbol>
  <symbol id="clipboard-check" viewBox="0 0 24 24"><path d="M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2"/><path d="M9 5a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2"/><path d="M9 14l2 2l4 -4"/></symbol>
  <symbol id="hammer" viewBox="0 0 24 24"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M11.414 10l-7.383 7.418a2.091 2.091 0 0 0 0 2.967a2.11 2.11 0 0 0 2.976 0l7.407 -7.385"/><path d="M18.121 15.293l2.586 -2.586a1 1 0 0 0 0 -1.414l-7.586 -7.586a1 1 0 0 0 -1.414 0l-2.586 2.586a1 1 0 0 0 0 1.414l7.586 7.586a1 1 0 0 0 1.414 0"/></symbol>
  <symbol id="circle-check" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"/><path d="M9 12l2 2l4 -4"/></symbol>
  <symbol id="player-stop" viewBox="0 0 24 24"><path d="M5 7a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2l0 -10"/></symbol>
  <symbol id="refresh" viewBox="0 0 24 24"><path d="M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4"/><path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4"/></symbol>
  <symbol id="maximize" viewBox="0 0 24 24"><path d="M4 8v-2a2 2 0 0 1 2 -2h2"/><path d="M4 16v2a2 2 0 0 0 2 2h2"/><path d="M16 4h2a2 2 0 0 1 2 2v2"/><path d="M16 20h2a2 2 0 0 0 2 -2v-2"/></symbol>
  <symbol id="share" viewBox="0 0 24 24"><path d="M3 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"/><path d="M15 6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"/><path d="M15 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"/><path d="M8.7 10.7l6.6 -3.4"/><path d="M8.7 13.3l6.6 3.4"/></symbol>
  <symbol id="flag" viewBox="0 0 24 24"><path d="M5 5a5 5 0 0 1 7 0a5 5 0 0 0 7 0v9a5 5 0 0 1 -7 0a5 5 0 0 0 -7 0v-9"/><path d="M5 21v-7"/></symbol>
  <symbol id="terminal-2" viewBox="0 0 24 24"><path d="M8 9l3 3l-3 3"/><path d="M13 15l3 0"/><path d="M3 6a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2l0 -12"/></symbol>
  <symbol id="chevron-left" viewBox="0 0 24 24"><path d="M15 6l-6 6l6 6"/></symbol>
  <symbol id="chevron-down" viewBox="0 0 24 24"><path d="M6 9l6 6l6 -6"/></symbol>
  <symbol id="code" viewBox="0 0 24 24"><path d="M7 8l-4 4l4 4"/><path d="M17 8l4 4l-4 4"/><path d="M14 4l-4 16"/></symbol>
  <symbol id="book" viewBox="0 0 24 24"><path d="M3 19a9 9 0 0 1 9 0a9 9 0 0 1 9 0"/><path d="M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0"/><path d="M3 6l0 13"/><path d="M12 6l0 13"/><path d="M21 6l0 13"/></symbol>
  <symbol id="message-circle" viewBox="0 0 24 24"><path d="M3 20l1.3 -3.9c-2.324 -3.437 -1.426 -7.872 2.1 -10.374c3.526 -2.501 8.59 -2.296 11.845 .48c3.255 2.777 3.695 7.266 1.029 10.501c-2.666 3.235 -7.615 4.215 -11.574 2.293l-4.7 1"/></symbol>
  <symbol id="dots" viewBox="0 0 24 24"><path d="M4 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M18 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/></symbol>
  <symbol id="heart-handshake" viewBox="0 0 24 24"><path d="M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572"/><path d="M12 6l-3.293 3.293a1 1 0 0 0 0 1.414l.543 .543c.69 .69 1.81 .69 2.5 0l1 -1a3.182 3.182 0 0 1 4.5 0l2.25 2.25"/><path d="M12.5 15.5l2 2"/><path d="M15 13l2 2"/></symbol>
  <symbol id="history" viewBox="0 0 24 24"><path d="M12 8l0 4l2 2"/><path d="M3.05 11a9 9 0 1 1 .5 4m-.5 5v-5h5"/></symbol>
  <symbol id="scale" viewBox="0 0 24 24"><path d="M7 20l10 0"/><path d="M6 6l6 -1l6 1"/><path d="M12 3l0 17"/><path d="M9 12l-3 -6l-3 6a3 3 0 0 0 6 0"/><path d="M21 12l-3 -6l-3 6a3 3 0 0 0 6 0"/></symbol>
  <symbol id="file-text" viewBox="0 0 24 24"><path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2"/><path d="M9 9l1 0"/><path d="M9 13l6 0"/><path d="M9 17l6 0"/></symbol>
  <symbol id="photo" viewBox="0 0 24 24"><path d="M15 8h.01"/><path d="M3 6a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-12"/><path d="M3 16l5 -5c.928 -.893 2.072 -.893 3 0l5 5"/><path d="M14 14l1 -1c.928 -.893 2.072 -.893 3 0l3 3"/></symbol>
  <symbol id="user" viewBox="0 0 24 24"><path d="M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0"/><path d="M6 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2"/></symbol>
  <symbol id="user-plus" viewBox="0 0 24 24"><path d="M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0"/><path d="M16 19h6"/><path d="M19 16v6"/><path d="M6 21v-2a4 4 0 0 1 4 -4h4"/></symbol>
  <symbol id="users-group" viewBox="0 0 24 24"><path d="M10 13a2 2 0 1 0 4 0a2 2 0 0 0 -4 0"/><path d="M8 21v-1a2 2 0 0 1 2 -2h4a2 2 0 0 1 2 2v1"/><path d="M15 5a2 2 0 1 0 4 0a2 2 0 0 0 -4 0"/><path d="M17 10h2a2 2 0 0 1 2 2v1"/><path d="M5 5a2 2 0 1 0 4 0a2 2 0 0 0 -4 0"/><path d="M3 13v-1a2 2 0 0 1 2 -2h2"/></symbol>
  <symbol id="settings" viewBox="0 0 24 24"><path d="M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065"/><path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"/></symbol>
  <symbol id="shield" viewBox="0 0 24 24"><path d="M12 3a12 12 0 0 0 8.5 3a12 12 0 0 1 -8.5 15a12 12 0 0 1 -8.5 -15a12 12 0 0 0 8.5 -3"/></symbol>
  <symbol id="star" viewBox="0 0 24 24"><path d="M12 17.75l-6.172 3.245l1.179 -6.873l-5 -4.867l6.9 -1l3.086 -6.253l3.086 6.253l6.9 1l-5 4.867l1.179 6.873l-6.158 -3.245"/></symbol>
  <symbol id="lock" viewBox="0 0 24 24"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6"/><path d="M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0"/><path d="M8 11v-4a4 4 0 1 1 8 0v4"/></symbol>
  <symbol id="switch-horizontal" viewBox="0 0 24 24"><path d="M16 3l4 4l-4 4"/><path d="M10 7l10 0"/><path d="M8 13l-4 4l4 4"/><path d="M4 17l9 0"/></symbol>
  <symbol id="logout" viewBox="0 0 24 24"><path d="M14 8v-2a2 2 0 0 0 -2 -2h-7a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2 -2v-2"/><path d="M9 12h12l-3 -3"/><path d="M18 15l3 -3"/></symbol>
</svg>`);

export const $ = (id: string): any => document.getElementById(id);
export const icon = (name: string) => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;

/** What to show for a program without a thumbnail */
/** What each kind of program is called. The server calls them the same thing */
export const typeNames = { blocks: "Blocks", webpage: "Webpage", sql: "SQL", pjs: "PJS", p5: "p5.js", python: "Python", lua: "Lua", ruby: "Ruby", c: "C", cpp: "C++", csharp: "C#", shader: "Shader" };
export const typeIcon = (type?: string | null) => type === "pjs" ? "palette" : type === "python" ? "python" : type === "sql" ? "database" : type === "lua" ? "moon" : type === "ruby" ? "diamond" : type === "c" || type === "cpp" || type === "csharp" ? type : type === "shader" ? "flame" : type === "blocks" ? "blocks" : type === "p5" ? "asterisk" : "world";

/** Someone's avatar. Usually their nickname's first letter, or an icon with no name. With who, their username, pointing at it shows more about them */
export const avatar = (name: string, img?: string, who = "") => {
  const about = `class="avatar"${who && ` data-who="${who}"`}`;
  return img ? `<img ${about} src="${img}" alt="">` : `<span ${about} aria-hidden="true">${name ? esc([...name][0]!.toUpperCase()) : icon("user")}</span>`;
};
/** Their username, for next to a nickname. Phones hide it where it's tight */
export const handle = (name: string, nick?: string) => nick && nick !== name ? ` <span class="handle quiet">@${esc(name)}</span>` : "";
/** A link to someone. Cards (the ones with a kind) only have room for the nickname, so the username is in the tooltip */
export function nickname(text: string, effect?: string) {
  if (!effect) return esc(text);
  const { name, parts, style } = drawNick(text, effect);
  return `<span class="${name}" style="${Object.entries(style).map(([key, value]) => `${key}: ${value}`).join("; ")}">${parts.map((part, i) => i % 2 ? `<i style="--n: ${(i - 1) / 2}">${esc(part)}</i>` : esc(part)).join("")}</span>`;
}
export const personLink = (name: string, nick?: string, kind = "", effect = "") => `<a${kind && ` class="${kind}"`} href="${profileOf(name)}" title="@${esc(name)}">${nickname(nick || name, effect)}</a>${kind ? "" : handle(name, nick)}`;
/** Someone in a list of people. more goes after their name, and buttons at the end */
export const personRow = (p: { name: string; nick?: string; img?: string }, more = "", buttons = "") => `<li>${avatar(p.nick || p.name, p.img, p.name)}<div>${personLink(p.name, p.nick)}${more}</div>${buttons}</li>`;

export type Me = { name?: string; colors?: string; agree?: boolean; nick?: string; paid?: number; until?: number; billing?: number; img?: string; unread?: number; notesOff?: string; newsOff?: string; showsOnline?: number; talksAt?: number | null; moderator?: string; modLook?: number; dev?: number; twoStep?: number; reports?: number; accounts?: { name: string; nick: string }[]; switched?: boolean; programs?: { id?: string; name: string; img?: string; type?: string | null; private?: number }[] };

const header = (user?: Me) => `<header class="header">
  <div>
    <button class="btn btn-icon" id="menu" aria-label="Menu" aria-controls="side"><svg class="icon-tabler" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/></svg></button>
    <a class="logo" href="/" aria-label="RunThisThing"><svg viewBox="14 4 770 186" aria-hidden="true"><use href="/logo.svg#logo"/></svg><svg class="rtt" viewBox="0 0 400 186" aria-hidden="true"><use href="/logo.svg#rtt"/></svg></a>
  </div>
  <form class="search" role="search" action="/search">
    ${icon("search")}<input type="search" id="q" name="q" placeholder="Search" aria-label="Search" value="${esc(new URLSearchParams(location.search).get("q") ?? "")}" required>
  </form>
  <div>
    <a class="btn btn-icon phone" href="/search" aria-label="Search">${icon("search")}</a>
    <a class="btn ${user ? "btn-main" : "btn-second"} no-phone" href="/program/new"><span>${icon("plus")}New Program</span></a>
    ${user ? `<a class="btn btn-main btn-icon phone" href="/program/new" aria-label="New Program">${icon("plus")}</a>
    ${withMenu("notes", `class="btn btn-icon" aria-label="Notifications${user.unread ? `, ${user.unread} new` : ""}">${icon("bell")}${user.unread ? `<span class="badge">${Math.min(user.unread, 99)}</span>` : ""}`, `<div id="notes-list" aria-live="polite"></div>`, "notes")}
    ${withMenu("you", `class="btn btn-icon" aria-label="You${user.reports ? `, ${user.reports} open reports` : ""}">${avatar(user.nick || user.name!, user.img, user.name)}${user.reports ? `<span class="badge">${Math.min(user.reports, 99)}</span>` : ""}`, `
        <a class="btn" href="${profileOf(user.name!)}"><span>${icon("user")}<span class="cut">${esc(user.nick || user.name!)}</span>${handle(user.name!, user.nick)}</span></a>
        ${user.accounts?.length ? withMenu("switch", `class="btn"><span>${icon("switch-horizontal")}Switch Account${icon("chevron-left")}</span>`,
          user.accounts.map(a => `<button class="btn switch-to" value="${esc(a.name)}"><span>${icon("user")}<span class="cut">${esc(a.nick || a.name)}</span>${handle(a.name, a.nick)}</span></button>`).join("")) : ""}
        <a class="btn" href="/teams"><span>${icon("users-group")}Teams</span></a>
        <a class="btn" href="/settings"><span>${icon("settings")}Settings</span></a>
        <a class="btn" href="/upgrade"><span>${icon("star")}Upgrade</span></a>
        ${user.moderator ? `<a class="btn" href="/reports"><span>${icon("shield")}Reports${user.reports ? ` (${user.reports})` : ""}</span></a>` : ""}
        ${user.dev ? `<a class="btn" href="/dev"><span>${icon("terminal-2")}Dev</span></a>` : ""}
        <button class="btn" id="sign-out"><span>${icon("logout")}Sign Out</span></button>`)}` :
    `<a class="btn" href="/account"><span>Sign In</span></a>
    <a class="btn btn-main" href="/account/sign-up"><span>Sign Up</span></a>`}
  </div>
</header>`;

/** A row of buttons where one is picked, like Recent and Top. React pages use Picks in Card.tsx */
export const picks = (row: HTMLElement, label: string, words: string[], now: string | undefined, then: (word: string) => unknown) => {
  Object.assign(row, { className: "tabs", role: "group", ariaLabel: label });
  row.innerHTML = words.map(w => `<button type="button" class="btn" value="${w}" aria-pressed="${w === now}"><span>${w}</span></button>`).join("");
  row.onclick = e => {
    const b = (e.target as Element).closest("button");
    if (!b) return;
    for (const other of row.children) other.ariaPressed = String(other === b);
    then(b.value);
  };
};
export const short = new Intl.NumberFormat("en", { notation: "compact" });
/** Sends you to another page and never finishes, so nothing after it runs */
export const leave = (to: string) => (location.replace(to), new Promise<never>(() => {}));
export const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

export const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
/** Like December 31, 2026 */
export const longDate = (at: string | number) => new Date(at).toLocaleDateString(undefined, { dateStyle: "long" });
/** Like December 2026 */
export const monthOf = (at: Date) => at.toLocaleDateString("en", { month: "long", year: "numeric" });
/** Signing in brings you back here after */
export const toSignIn = () => void (location.href = "/account?next=" + encodeURIComponent(location.pathname));

export const ago = (date: Date) => `<time datetime="${date.toISOString()}" title="${date.toLocaleString()}">${words(date)}</time>`;

const sidebar = (programs: Me["programs"], name = "") => `<div>
  <button class="btn btn-icon side-close" id="close" aria-label="Close Menu">${icon("x")}</button>
  <nav id="pages" aria-label="Site">
    ${([["news", "News", "/"], ["world", "Community", "/community"], ["help-circle", "Help Requests", "/help"], ["school", "Learn", "/learn"]] as const).map(([image, name, to]) => `<a class="btn" href="${to}"><span>${icon(image)}${name}</span></a>`).join("")}
  </nav>
  <hr>
  ${!programs ? `<a class="btn btn-main" href="/account/sign-up"><span>Sign Up</span></a>` : `
  <div class="side-row"><h2>Your Programs</h2><a class="btn btn-icon" href="/program/new" aria-label="New Program">${icon("plus")}</a></div>
  ${programs.length > 10 ? `<div class="search">${icon("search")}<input type="search" id="find" placeholder="Find a program" aria-label="Find a program"></div>` : ""}
  <ul id="mine"></ul>
  <p class="none" id="none" hidden></p>
  <div class="side-row">
    ${programs.length ? `<a class="btn" href="${profileOf(name)}"><span>View All</span></a>` : ""}
    <button class="btn" id="more"><span>Show More</span></button>
  </div>`}
  <nav class="side-legal quiet" aria-label="More">
    <a href="/upgrade">Upgrade</a> <a href="/tip">Tip</a>
    ${[["terms", "Terms"], ["privacy", "Privacy"], ["guidelines", "Guidelines"], ["copyright", "Copyright"], ["parents", "Parents"]].map(([at, name]) => `<a href="/legal#${at}">${name}</a>`).join("")}
    <a href="https://github.com/getlowarc/runthisthing">Source Code</a>
    <a href="/licenses">Open Source</a>
    <a href="https://status.runthisthing.com">Uptime</a>
  </nav>
</div>`;

const side = $("side");
/** A phone, either way up */
export const small = matchMedia("(max-width: 768px), (max-height: 479px)");
/** Only when you press something, or it would slide in on every page */
const slide = () => { side.classList.add("is-moving"); setTimeout(() => side.classList.remove("is-moving"), 300); };
const sync = () => $("menu") && ($("menu").ariaExpanded = small.matches ? side.matches(":modal") : side.open);

let known: Me | undefined, asOf = -1, askedAt = 0, asking: Promise<Me> | undefined;
const askMe = (): Promise<Me> => asking ??= (async () => {
  const at = changed(), { data, error } = await call("/me");
  asking = undefined;
  if (at !== changed()) return askMe(); // something changed while it was loading
  if (!error) {
    known = data; showing.name = data.name ?? ""; asOf = at; askedAt = performance.now();
    const colors = data.colors ?? "";
    if (colors !== (localStorage.getItem("presets") ?? "")) void import("./presets.ts").then(m => m.follow(colors, !!data.name)).catch(() => {});
    else localStorage.removeItem("presets unsaved");
  }
  return data;
})();
/** When you can comment and post, if your account is too new. Only knows once the page is showing */
export const talksAt = () => known?.talksAt && known.talksAt > Date.now() ? new Date(known.talksAt).toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" }) : "";
/** You. If it already knows, it uses that and checks for anything new in the background */
export const getMe = async () => {
  if (known && asOf === changed() && performance.now() - askedAt < 2000) return known; // the header and the page both ask
  if (!known?.name || asOf !== changed()) return here(askMe());
  const was = known;
  void askMe().then(me => { if (me.name && shown === JSON.stringify(was)) show(me); });
  return was;
};

let on: string | undefined, shown = "";
/** page is the sidebar link you're on. The header and sidebar only get redrawn if something in them changed */
export const show = (me: Me, page = on) => {
  on = page;
  const now = JSON.stringify(me);
  if (now !== shown && !(me.name && isMenuOpen())) { shown = now; draw(me); }
  for (const link of $("pages").children) {
    const here = ((link as HTMLAnchorElement).pathname.slice(1) || "news") === page;
    link.ariaCurrent = here ? "page" : null;
  }
  const ask = !!me.agree && page !== "legal" && page !== "settings"; // so you can read them, or delete your account instead
  if (ask) void import("./agree.ts").then(m => m.default());
  else $("agree")?.remove();
};
/** closed is for pages that start without the sidebar */
export const setSide = (closed?: string) => {
  if (closed === side.dataset.closed) return;
  if (closed) side.dataset.closed = closed;
  else delete side.dataset.closed;
  if (!side.matches(":modal")) fitSide();
};

/** Changes the number on the bell without redrawing the rest */
export const setUnread = (n: number) => {
  const bell = $("notes");
  if (!bell || !known || known.unread === n) return;
  known.unread = n;
  shown = JSON.stringify(known);
  bell.querySelector(".badge")?.remove();
  if (n) bell.insertAdjacentHTML("beforeend", `<span class="badge">${Math.min(n, 99)}</span>`);
  bell.ariaLabel = "Notifications" + (n ? `, ${n} new` : "");
};

/** Goes home after, since the other account might not get to see this page */
export const switchTo = (b: Element, name: string) => send(b, async () => {
  const { error } = await api("/switch", { name });
  if (error) return { error };
  localStorage.removeItem("presets unsaved"); // or they'd save to the other account
  return goTo("/");
});

const draw = (me: Me) => {
  const typed = $("q")?.value;
  const user = me.name ? me : undefined, programs = user && (user.programs ?? []);
  $("header").innerHTML = header(user);
  if (typed) $("q").value = typed;
  document.body.classList.toggle("is-upgraded", !!me.paid);
  side.innerHTML = sidebar(programs, me.name);
  if ($("notes")) $("notes-menu").ontoggle = async (e: ToggleEvent) => {
    if (e.newState !== "open") return;
    const { data: list, error } = await api("/notifications");
    if (error) return void tell(error);
    await formatNotes(list);
    $("notes-list").innerHTML = list.length ? list.map(noteRow).join("") : `<p class="none">No notifications yet.</p>`;
    clearToasts();
    if (!user?.unread && !list.some((n: { new?: number }) => n.new)) return;
    setUnread(0);
    api("/notifications/seen", {});
  };
  for (const b of document.querySelectorAll<HTMLButtonElement>(".switch-to")) b.onclick = () => switchTo(b, b.value);
  if ($("sign-out")) $("sign-out").onclick = () => send($("sign-out"), async () => {
    const { error } = await api("/auth/sign-out", {});
    return error ? { error } : goTo("/account");
  });

  $("menu").onclick = () => {
    slide();
    if (small.matches) { side.close(); side.showModal(); }
    else side.open = !side.open;
    sync();
  };
  $("close").onclick = () => { slide(); side.close(); };
  sync();
  if (!programs) return;

  let max = 5;
  const list = () => {
    const find = $("find")?.value.trim().toLowerCase() ?? "";
    const found = programs.filter(({ name }) => name.toLowerCase().includes(find));
    $("mine").innerHTML = found.slice(0, max).map(({ id, name, img, type }) => `<li><a class="btn" href="/program/${id}" title="${esc(name)}"><span>
      ${img ? `<img class="tiny-thumb" src="${img}" alt="">` : `<svg class="tiny-thumb" data-look="${typeIcon(type)}" aria-hidden="true"><use href="#${typeIcon(type)}"/></svg>`}<span class="cut">${esc(name)}</span></span></a></li>`).join("");
    $("more").hidden = found.length <= max;
    $("none").hidden = found.length > 0;
    $("none").textContent = programs.length ? "Nothing found." : "No programs yet.";
  };
  $("more").onclick = () => { max += 5; list(); };
  if ($("find")) $("find").oninput = () => { max = 5; list(); };
  list();
};

side.onclose = sync;
side.onclick = (e: Event) => { if (side.matches(":modal") && (e.target === side || (e.target as Element).closest("a"))) { slide(); side.close(); } }; // without the braces it gives back false, which stops links
const fitSide = small.onchange = () => { side.close(); side.open = !small.matches && !side.dataset.closed; sync(); };
watchNotes(() => known);
