const navItems = [
  { name: 'Dashboard', active: true },
  { name: 'Projects', active: false },
  { name: 'Tasks', active: false },
  { name: 'Time Tracker', active: false },
  { name: 'Settings', active: false },
]

export default function Sidebar({ isOpen, onClose }) {
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-900/40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
      aria-label="Main navigation"
      className={`fixed inset-y-0 left-0 z-30 w-64 transform border-r border-slate-200 bg-white pt-16 transition-transform duration-200 ease-in-out lg:static lg:translate-x-0 lg:pt-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <nav className="flex flex-col gap-1 p-4">
          <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Menu
          </p>
          {navItems.map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={onClose}
              className={`flex items-center rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                item.active
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {item.name}
            </button>
          ))}
        </nav>
      </aside>
    </>
  )
}
