import { Link } from 'react-router-dom';
import { isLoggedIn } from '../api/index.js';
import './Header.css';

// Top bar. Shows the user's name when logged in, otherwise a Log in link.
// title: optional page heading shown under the top row (e.g. "Statistics").
export default function Header({ username, showBigTitle = false, title }) {
  // Until someone logs in, the back end still sends the demo user's name,
  // so only show a name when there is a login token.
  const loggedIn = isLoggedIn() && username;
  return (
    <header className="header">
      <div className="header__row">
        <span className="header__tag">IPPT COMPANION</span>
        {loggedIn ? (
          <Link to="/login" className="header__account">
            <span className="header__avatar" aria-hidden="true">
              {username[0].toUpperCase()}
            </span>
            <span>{username}</span>
          </Link>
        ) : (
          <Link to="/login" className="header__account">Log in</Link>
        )}
      </div>
      {showBigTitle && <h1 className="header__title">GO FOR GOLD</h1>}
      {title && <h1 className="header__page-title">{title}</h1>}
    </header>
  );
}
