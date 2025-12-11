import React from "react";

export default function HomePage() {

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    //TO DO!!!!
  };
 return (
   

  
    <div className="flex h-screen overflow-hidden">
      


 <div className="flex flex-col w-80 flex-shrink-0">

  
<div className=" overflow-y-auto bg-blue-600 flex-1 flex-col  text-white font-bold">
        <div className="flex items-center justify-center">
          chats
        </div>
        <div className=" mx-auto w-3/4  bg-yellow-600 h-6 rounded-lg flex items-center justify-center">
             🔍search
        </div>
      </div>

      <div className="bg-sky-600 h-20 flex items-center justify-center text-white font-bold justify-evenly">
        <div className="w-12 h-12 hover:opacity-80 transition" >

          <div>  </div>
            <img src="./favicon.ico" className="w-full h-full object-cover"/>
            <button type="submit" className="w-20 h-20">  

          </button>
        </div>
      <div className="w-12 h-12 hover:opacity-80 transition">

          <div>  </div>
            <img src="./favicon.ico" className="w-full h-full object-cover"/>
            <button type="submit" className="w-20 h-20">  

          </button>
        </div>
      <div className="w-12 h-12 hover:opacity-80 transition">

          <div>  </div>
            <img src="./favicon.ico" className="w-full h-full object-cover"/>
            <button type="submit" className="w-20 h-20">  

          </button>
        </div>
      <div className="w-12 h-12 hover:opacity-80 transition">

          <div>  </div>
            <img src="./favicon.ico" className="w-full h-full object-cover"/>
            <button type="submit" className="w-20 h-20">  

          </button>
        </div>  
          
          
      </div>
</div>
      <div className="bg-yellow-600 flex-1 h-full flex items-center justify-center text-white font-bold">
        home
      </div>
    </div>
  );
}
