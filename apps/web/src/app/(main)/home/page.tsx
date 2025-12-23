/* trunk-ignore-all(prettier) */
import React from "react";

export default function HomePage() {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    //TO DO!!!!
  };
  
 return (
   <div className="flex h-screen overflow-hidden">
{/* Sidebar */}
 <div className="flex flex-col w-80 flex-shrink-0 bg-sky-600 text-white font-bold">
    {/* Header */}
<div className="py-3 space-y-2 w-80">
     <div className="flex items-center justify-center">
          Chats
        </div>
        <div className=" mx-auto w-3/4  bg-sky-400 h-6 rounded-lg flex items-center justify-center">
             🔍Search
        </div>
      </div>

{/* Sidebar */}

<div className=" overflow-y-auto bg-sky-600  flex-col  text-white font-bold">
    Lorem ipsum dolor sit amet consectetur adipisicing elit. Aut quidem nobis expedita magni aspernatur dolor et repellendus, unde voluptatum exercitationem, molestias sit adipisci accusamus aliquam incidunt eaque quos. Totam, excepturi! Lorem ipsum dolor sit, amet consectetur adipisicing elit. Consequatur illum porro officia corporis necessitatibus! Quam aperiam debitis, rem fuga fugiat tempore culpa ipsum expedita, rerum nihil eaque veniam earum suscipit. Lorem ipsum dolor, sit amet consectetur adipisicing elit. Qui rem adipisci aut assumenda temporibus ad corporis excepturi magni dolore beatae voluptatum aspernatur, dolorem minus eaque! Aliquam facere consequatur provident optio. Lorem, ipsum dolor sit amet consectetur adipisicing elit. Mollitia porro, sunt voluptatem earum recusandae possimus ab itaque iusto ipsam inventore, odit saepe, voluptatibus natus tempora rerum aliquam? Tempora, quo saepe? Lorem ipsum dolor, sit amet consectetur adipisicing elit. Rerum iste dolor vitae ipsam accusantium adipisci impedit nihil sint molestiae dicta earum, maxime recusandae similique ea perspiciatis fugiat. Vitae, voluptate hic! Lorem ipsum, dolor sit amet consectetur adipisicing elit. Ipsam, aliquid. Velit delectus numquam, dolorum sit, temporibus architecto nesciunt esse tempore ipsam beatae neque qui ex maxime ut, exercitationem provident quasi! Lorem ipsum dolor sit amet consectetur adipisicing elit. Omnis suscipit enim dicta repellendus praesentium et illum cupiditate quia eveniet iusto a quas, consequatur iste illo ducimus eos possimus? Natus, dolorem? Lorem ipsum dolor, sit amet consectetur adipisicing elit. Dolorem voluptas, esse molestiae consequatur similique dicta dolor repellendus distinctio adipisci! Nulla voluptatum enim amet culpa earum distinctio deserunt corrupti, temporibus nemo.
</div>
{/* Footer */}
   <div className="bg-sky-300 h-20 mt-auto flex items-center justify-center text-white font-bold justify-evenly">
        <div className="w-12 h-12 hover:opacity-80 transition" >

          <div>  </div>
            <img src="./favicon.ico" className="w-full h-full object-cover"/>
            <button type="submit" className="w-20 h-20">

        <div className="bg-sky-600 h-20 flex items-center justify-center text-white font-bold justify-evenly">
          <div className="w-12 h-12 hover:opacity-80 transition">
            <div> </div>
            <img src="./favicon.ico" className="w-full h-full object-cover" />
            <button type="submit" className="w-20 h-20"></button>
          </div>
          <div className="w-12 h-12 hover:opacity-80 transition">
            <div> </div>
            <img src="./favicon.ico" className="w-full h-full object-cover" />
            <button type="submit" className="w-20 h-20"></button>
          </div>
          <div className="w-12 h-12 hover:opacity-80 transition">
            <div> </div>
            <img src="./favicon.ico" className="w-full h-full object-cover" />
            <button type="submit" className="w-20 h-20"></button>
          </div>
          <div className="w-12 h-12 hover:opacity-80 transition">
            <div> </div>
            <img src="./favicon.ico" className="w-full h-full object-cover" />
            <button type="submit" className="w-20 h-20"></button>
          </div>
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




      <div className="bg-sky-500 flex-1 h-full flex items-center justify-center text-white font-bold">
        home
      </div>
    </div>
  );
}