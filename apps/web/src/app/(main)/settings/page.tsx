'use client'

export default function HomePage() {
  return (
    <div className="flex h-screen w-full overflow-hidden overflow-x-hidden min-h-screen">
      {/* Sidebar */}
      <div className="flex flex-col w-80 flex-shrink-0 bg-sky-600 text-white font-bold">
        {/* Header */}
        <div className="py-3 space-y-2 w-80">
          <div className="flex items-center justify-center">Settings</div>
          <div className="mx-auto w-[90%] bg-sky-400 h-6 rounded-lg flex items-center justify-center">
            🔍Search
          </div>
        </div>

        {/* Sidebar chats */}
        <div className="flex-1 overflow-y-auto px-4 py-2 space-y-4">
          <div className="flex flex-row items-center bg-sky-300 mx-auto w-[90%] h-25 rounded-lg p-4 gap-4">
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
        <div className="h-20 bg-sky-700 flex items-center justify-evenly shadow-inner">
          <button className="w-12 h-12 hover:bg-sky-600 rounded-full transition flex items-center justify-center">
            <img src="./favicon.ico" alt="icon" className="w-6 h-6 object-cover" />
          </button>
          <button className="w-12 h-12 hover:bg-sky-600 rounded-full transition flex items-center justify-center">
            <img src="./favicon.ico" alt="icon" className="w-6 h-6 object-cover" />
          </button>
          <button className="w-12 h-12 hover:bg-sky-600 rounded-full transition flex items-center justify-center">
            <img src="./favicon.ico" alt="icon" className="w-6 h-6 object-cover" />
          </button>
          <button className="w-12 h-12 hover:bg-sky-600 rounded-full transition flex items-center justify-center">
            <img src="./favicon.ico" alt="icon" className="w-6 h-6 object-cover" />
          </button>
        </div>
      </div>

      {/* Home */}
      <div className="bg-sky-500 flex-1 w-full h-full flex flex-col text-white font-bold">
        {/* header home */}
        <div className="flex items-center w-full h-10 bg-sky-700 justify-between px-4">
          <div className="flex items-center justify-center text-[20px]">Edit profile</div>
          <button className="hover:bg-blue-600 rounded-full transition flex items-center justify-center text-[18px] px-4 py-1">
            Done
          </button>
        </div>

        {/* Main content */}
        <div className="flex-1 flex items-start justify-center mt-8">
          <div className="bg-blue-600 w-140 h-30 rounded-3xl flex items-center justify-start">
            <button className="w-18 h-18 hover:bg-sky-600 rounded-full transition flex items-center justify-center m-4">
              <img src="./favicon.ico" alt="icon" className="w-18 h-18 object-cover " />
            </button>

           <div className="flex-1 mr-4 flex items-start pb-8">
             <input
              type="text"
              placeholder="User Name "
              className="w-full
               px-4 py-2.5
               border border-[#51bbfe]/40 dark:border-[#51bbfe]/30
               rounded-xl
               focus:outline-none
               focus:ring-2 focus:ring-[#51bbfe] bg-white dark:bg-zinc-800/70
               text-black dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 transition-all"
              />
           </div>
          </div>
        </div>
      </div>
    </div>
  )
}
