/* trunk-ignore-all(prettier) */
import React from "react";

export default function HomePage() {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    //TO DO!!!!
  };

 return (
   <div className="flex h-screen w-full overflow-hidden overflow-x-hidden min-h-screen">



{/* Sidebar */}
 <div className="flex flex-col w-80 flex-shrink-0 bg-sky-600 text-white font-bold">

    {/* Header */}
<div className="py-3 space-y-2 w-80">
     <div className="flex items-center justify-center">
          Settings
        </div>
        <div className=" mx-auto w-[90%] bg-sky-400 h-6 rounded-lg flex items-center justify-center">
             🔍Search
        </div>
      </div>

{/* Sidebar chats */}

<div className=" flex-1 overflow-y-auto px-4 py-2 space-y-4">
    <div className="flex flex-col  bg-sky-300  mx-auto w-[90%] h-25 rounded-lg flex items-center relative flex-row items-center">

  {/* Avatar foto*/}
        <div className=" self-start w-15 h-15 hover:opacity-80 transition absolute top-1/2 -translate-y-1/2 left-4" >

          <div>  </div>
            <img src="./favicon.ico" className="w-full h-full object-cover"/>
            <button type="submit" className="w-20 h-20">

          </button>
        </div>
    {/* User info*/}
    <div className=" text-left ml-20 flex-row items-center">
        <div className="text-left ml-4 ">
          User Name
        </div>
         <div className="text-left ml-4">
            User phone number
        </div>
        <div className="text-left ml-4">
            User Email
        </div>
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
      <div className="bg-sky-500 flex-1 h-full flex items-start justify-center text-white font-bold relative">
        {/* header home */}
       <div className="flex absolute top-0 items-starts w-full h-10 bg-sky-700 justify-center">
              <div className="flex items-center justify-center text-[20px]">
                Edit profile
              </div>

               <button className="absolute right-4 top-2  hover:bg-blue-600 rounded-full transition flex items-center justify-center text-[18px] px-4 ">
                 Done
               </button>
       </div>
      <div className="mt-20 bg-blue-600 w-180 h-30 rounded-3xl">
        <button className="w-12 h-12 hover:bg-sky-600 rounded-full transition flex items-center justify-center">
              <img src="./favicon.ico" alt="icon" className="w-6 h-6 object-cover" />
        </button>

      </div>
        home
      </div>
    </div>
  );
}