import { Link, NavLink, Outlet } from 'react-router-dom';

const navItems = [
  { to: '/', label: 'Dashboard' },
  { to: '/agents', label: 'Agents' },
  { to: '/guardrails', label: 'Guardrails' },
];

export function AppLayout() {
  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-black/10 bg-white/70 p-5 backdrop-blur md:min-h-screen md:border-b-0 md:border-r">
        <Link to="/" className="block text-xl font-bold tracking-tight text-ink">
          AgentQA
        </Link>
        <p className="mt-2 text-sm text-ink/70">Production QA for web AI agents</p>

        <nav className="mt-6 flex gap-2 md:flex-col">
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-moss text-white'
                    : 'bg-white/70 text-ink hover:bg-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <main className="p-5 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}
