// The pages of the open tab.
import { Link } from "@tanstack/react-router";
import type { Place } from "../lib/nav";

export function SideMenu({ place }: { place: Place }) {
  return (
    <div className="side-menu">
      {place.menu.filter((group) => !group.hidden).map((group) => (
        <div key={group.title}>
          <p>{group.title}</p>
          <ul>
            {group.pages.map((p) => (
              <li key={p.url}>
                <Link to={p.url} activeOptions={{ exact: true, includeHash: false }}>
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
