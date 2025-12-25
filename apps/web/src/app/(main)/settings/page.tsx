'use client';

export default function HomePage() {
  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      
      <div className="flex flex-col w-80 flex-shrink-0 bg-sky-600 text-white font-bold h-full">
        
        <div className="py-4 space-y-3 flex-shrink-0 shadow-sm z-10">
          <div className="flex items-center justify-center text-lg">
            Chats
          </div>
          <div className="mx-auto w-3/4 bg-sky-500/50 hover:bg-sky-500 transition h-8 rounded-lg flex items-center justify-center cursor-pointer text-sm">
            🔍 Search
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-2 space-y-4 scrollbar-thin scrollbar-thumb-sky-400">
          <p>
            Lorem ipsum dolor sit amet consectetur adipisicing elit. Aut quidem nobis expedita magni aspernatur dolor et repellendus, unde voluptatum exercitationem, molestias sit adipisci accusamus aliquam incidunt eaque quos. Totam, excepturi!
          </p>
          <p>
            Lorem ipsum dolor sit, amet consectetur adipisicing elit. Consequatur illum porro officia corporis necessitatibus! Quam aperiam debitis, rem fuga fugiat tempore culpa ipsum expedita, rerum nihil eaque veniam earum suscipit.
          </p>
          <p>
             Lorem ipsum dolor, sit amet consectetur adipisicing elit. Qui rem adipisci aut assumenda temporibus ad corporis excepturi magni dolore beatae voluptatum aspernatur, dolorem minus eaque! Aliquam facere consequatur provident optio.
          </p>
          <p>
            Lorem, ipsum dolor sit amet consectetur adipisicing elit. Mollitia porro, sunt voluptatem earum recusandae possimus ab itaque iusto ipsam inventore, odit saepe, voluptatibus natus tempora rerum aliquam? Tempora, quo saepe?
          </p>
          <p>
             Lorem ipsum dolor, sit amet consectetur adipisicing elit. Rerum iste dolor vitae ipsam accusantium adipisci impedit nihil sint molestiae dicta earum, maxime recusandae similique ea perspiciatis fugiat. Vitae, voluptate hic!
          </p>
          <p>
             Lorem ipsum dolor sit amet consectetur adipisicing elit. Omnis suscipit enim dicta repellendus praesentium et illum cupiditate quia eveniet iusto a quas, consequatur iste illo ducimus eos possimus? Natus, dolorem?
          </p>
           <p>
             Lorem ipsum dolor, sit amet consectetur adipisicing elit. Dolorem voluptas, esse molestiae consequatur similique dicta dolor repellendus distinctio adipisci! Nulla voluptatum enim amet culpa earum distinctio deserunt corrupti, temporibus nemo.
          </p>
        </div>

        <div className="h-20 bg-sky-700 flex-shrink-0 flex items-center justify-evenly shadow-inner z-10">
          <button className="w-12 h-12 flex items-center justify-center rounded-full hover:bg-white/20 transition duration-200">
            <img src="./favicon.ico" alt="Icon 1" className="w-6 h-6 object-cover pointer-events-none"/>
          </button>

          <button className="w-12 h-12 flex items-center justify-center rounded-full hover:bg-white/20 transition duration-200">
            <img src="./favicon.ico" alt="Icon 2" className="w-6 h-6 object-cover pointer-events-none"/>
          </button>

          <button className="w-12 h-12 flex items-center justify-center rounded-full hover:bg-white/20 transition duration-200">
            <img src="./favicon.ico" alt="Icon 3" className="w-6 h-6 object-cover pointer-events-none"/>
          </button>

          <button className="w-12 h-12 flex items-center justify-center rounded-full hover:bg-white/20 transition duration-200">
            <img src="./favicon.ico" alt="Icon 4" className="w-6 h-6 object-cover pointer-events-none"/>
          </button>
        </div>

      </div>

      <div className="bg-sky-50 flex-1 h-full flex items-center justify-center text-sky-800 font-bold text-2xl shadow-inner">
        Home Area
      </div>
    </div>
  );
}