'use client'

export default function HomePage() {
  return (
    <div className="flex h-screen w-full overflow-hidden overflow-x-hidden min-h-screen">
      {/* Sidebar */}
      <div className="flex flex-col w-80 flex-shrink-0 bg-slate-700 text-white font-bold">
        {/* Header */}
        <div className="py-3 space-y-2 w-80">
          <div className="flex items-center justify-center">Settings</div>
          <div className="mx-auto w-[90%] bg-slate-800 h-6 rounded-2xl flex items-center justify-center">
            🔍Search
          </div>
        </div>

        {/* Sidebar chats */}
        <div className="flex-1 overflow-y-auto px-4 py-2 space-y-4">
          <div className="flex flex-row items-center bg-slate-800 mx-auto w-[90%] h-25 rounded-2xl p-4 gap-4">
            {/* Avatar foto */}
            <div className="w-15 h-15 hover:opacity-80 transition flex-shrink-0">
              <img
                src="./favicon.ico"
                className="w-full h-full object-cover rounded-full"
                alt="avatar"
              />
            </div>
            {/* User info */}
            <div className="flex flex-col text-left gap-1">
              <div className="text-left">User Name</div>
              <div className="text-left">User phone number</div>
              <div className="text-left">User Email</div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="h-20 bg-slate-800 flex items-center justify-evenly shadow-inner">
          <button className="w-12 h-12 hover:bg-slate-900 rounded-full transition flex items-center justify-center">
            <img src="./favicon.ico" alt="icon" className="w-6 h-6 object-cover" />
          </button>
          <button className="w-12 h-12 hover:bg-slate-900 rounded-full transition flex items-center justify-center">
            <img src="./favicon.ico" alt="icon" className="w-6 h-6 object-cover" />
          </button>
          <button className="w-12 h-12 hover:bg-slate-900 rounded-full transition flex items-center justify-center">
            <img src="./favicon.ico" alt="icon" className="w-6 h-6 object-cover" />
          </button>
          <button className="w-12 h-12 hover:bg-slate-900 rounded-full transition flex items-center justify-center">
            <img src="./favicon.ico" alt="icon" className="w-6 h-6 object-cover" />
          </button>
        </div>
      </div>

      {/* Home */}
      <div className=" bg-slate-900 flex-1 w-full h-full flex flex-col text-white font-bold">
        {/* header home */}
        <div className="flex items-center w-full h-10 bg-slate-800 justify-between px-4">
          <div className="flex items-center justify-center text-[20px]">Edit profile</div>
          <button className="hover:bg-slate-800 rounded-full transition flex items-center justify-center text-[18px] px-4 py-1">
            Done
          </button>
        </div>

        {/* Main content */}
        <div className="flex-1 flex justify-start mt-8">
            {/* CENTRAL COLUMN */}
            <div className="mx-auto w-160 max-w-[900px] flex flex-col gap-6">

              {/* Avatar + input */}
              <div className="bg-slate-800 h-30 rounded-2xl flex items-center gap-4 px-6">
                <button className="w-18 h-18 hover:bg-slate-900 rounded-full transition flex items-center justify-center">
                  <img src="./favicon.ico" alt="icon" className="w-18 h-18 object-cover" />
                </button>

                <input
                  type="text"
                  placeholder="User Name"
                  className="flex-1
                    px-4 py-2.5
                    border border-[#51bbfe]/40
                    rounded-xl
                    focus:outline-none
                    focus:ring-2 focus:ring-[#51bbfe]
                    bg-slate-700 dark:bg-zinc-800/70
                    text-white dark:text-white
                    placeholder-white/50
                    transition-all"
                />
            </div>

              {/* Description */}
              <div className="bg-slate-800 h-12 rounded-2xl px-6 flex items-center">
                 <input
                  type="text"
                  placeholder="Description"
                  className="
                    w-full h-full
                    bg-transparent
                    border-none
                    outline-none
                  text-white
                  placeholder-white/60
                    text-lg
                    focus:ring-0
                  "
                />
              </div>

              {/* Birthday */}
              <div className="w-full max-w-[900px] bg-slate-800 rounded-2xl px-6 py-4 text-white">
              {/* Top row */}
              <div className="flex items-center justify-between">
                <span className="text-base font-medium text-white/90">
                  Birthday
                </span>
                <span className="text-base text-white/70">
                  XX m. XXXX y.
                </span>
              </div>
              {/* Divider */}
              <div className="mt-3 h-px bg-white/10" />
              {/* Bottom action */}
              <button className="mt-3 text-left text-red-500 hover:text-red-400 transition">
                remove
              </button>
            </div>



         {/*Additional information*/}
          <div className="w-full max-w-[900px] bg-slate-800 rounded-2xl px-6 py-4 text-white">
              <div className="divide-y divide-white/10">
                <div className="flex items-center justify-between py-3">
                  <span>User name</span>
                  <button className="text-blue-500 hover:text-blue-400 transition">
                    @xxxxxxx
                  </button>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span>Phone number</span>
                   <button className="text-blue-500 hover:text-blue-400 transition">
                    +XX XXX XXX XXXX
                  </button>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span>Color</span>
                  <span>2</span>
                </div>
              </div>
            </div>

          {/*Account management*/}
          <div className="w-full max-w-[900px] bg-slate-800 rounded-2xl px-6 py-4 text-white">
              <div className="divide-y divide-white/10">
                <div className="flex items-center justify-between py-3">
                  <button className="text-blue-500 hover:text-blue-400 transition">
                    Додати акаунт
                  </button>
                </div>
                <div className="flex items-center justify-between py-3">
                   <button className="text-red-500 hover:text-red-400 transition">
                    Exit
                  </button>
                </div>
              </div>
            </div>


            </div>
        </div>

      </div>
    </div>
  )
}
