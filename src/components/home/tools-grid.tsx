import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { HOME_TOOL_GROUPS } from './tool-directory';

export function ToolsGrid() {
  return HOME_TOOL_GROUPS.map(({title, id, tools}) => (
    <section className="home-family" key={id} aria-labelledby={`home-${id}`}>
      <h2 className="home-section-title" id={`home-${id}`}>{title}</h2>
      <ul className="home-tool-list">
        {tools.map(({ href, icon: Icon, title, description }) => {
          const key = `home-${href.slice(1)}`;
          return (
            <li key={href}>
              <Link href={href} className="home-tool" aria-labelledby={key} aria-describedby={`${key}-description`}>
                <span className="home-tool-icon"><Icon size={21} strokeWidth={1.65} aria-hidden="true" /></span>
                <span className="home-tool-copy">
                  <span id={key} className="home-tool-title">{title}</span>
                  <span id={`${key}-description`} className="home-tool-description">{description}</span>
                </span>
                <ChevronRight size={15} aria-hidden="true" className="home-tool-arrow" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  ));
}
