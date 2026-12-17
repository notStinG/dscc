import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { logOut } from '../api/index.js';
import { flushStations } from '../api/stationSaver.js';
import './ProfileMenu.css';
 
// Round profile button in the header. Pressing it opens a dropdown with Log out.
export default function ProfileMenu({ username }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const buttonRef = useRef(null);
 
  // While open, close on a press outside the menu or on Escape.
  useEffect(() => {
    if (!open) return undefined;
    function handlePointerDown(e) {
      if (!menuRef.current.contains(e.target)) setOpen(false);
    }
    function handleKeyDown(e) {
      if (e.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current.focus();
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);
 
  async function handleLogOut() {
    await flushStations(); // saving needs the login token, so finish that first
    logOut();
    navigate('/login', { replace: true });
  }
 
  return (
    <div className="profile-menu" ref={menuRef}>
      <button type="button" className="profile-menu__button" ref={buttonRef}
        aria-label="Profile menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="profile-menu__avatar" aria-hidden="true">
          {username[0].toUpperCase()}
        </span>
        <svg className="profile-menu__arrow" width="16" height="16" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
 
      {open && (
        <div className="profile-menu__dropdown card">
          <button type="button" className="profile-menu__logout" onClick={handleLogOut}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 4H5v16h5" /><path d="M15 8l4 4-4 4M19 12H9" />
            </svg>
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
