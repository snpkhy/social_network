'use client';

export default function HomePage() {
  return (
    <div className="flex h-screen overflow-hidden bg-gray-100">
      
      {/* Sidebar */}
      <div className="flex w-80 flex-col bg-sky-600 text-white font-bold flex-shrink-0">
        
        {/* Sidebar: Header (Fixed) */}
        <div className="py-4 space-y-3 shadow-md z-10 bg-sky-600">
          <div className="flex items-center justify-center text-xl">Chats</div>
          <div className="mx-auto w-3/4 bg-sky-500/50 hover:bg-sky-500 transition h-8 rounded-lg flex items-center justify-center cursor-pointer text-sm">
            🔍 Search
          </div>
        </div>

        {/* Sidebar: Content (Scrollable) */}
        {/* flex-1 змушує цей блок зайняти весь вільний простір, overflow-y-auto додає скрол */}
        <div className="flex-1 overflow-y-auto px-4 py-2 space-y-4">
          <p>
            Lorem ipsum dolor sit amet consectetur adipisicing elit. Aut quidem
            nobis expedita magni aspernatur dolor et repellendus, unde
            voluptatum exercitationem, molestias sit adipisci accusamus aliquam
            incidunt eaque quos. Totam, excepturi!
          </p>
          <p>
            Lorem ipsum dolor sit, amet consectetur adipisicing elit.
            Consequatur illum porro officia corporis necessitatibus! Quam
            aperiam debitis, rem fuga fugiat tempore culpa ipsum expedita, rerum
            nihil eaque veniam earum suscipit.
          </p>
          <p>
            Lorem ipsum dolor, sit amet consectetur adipisicing elit. Qui rem
            adipisci aut assumenda temporibus ad corporis excepturi magni dolore
            beatae voluptatum aspernatur, dolorem minus eaque! Aliquam facere
            consequatur provident optio.
          </p>
          <p>
            Lorem, ipsum dolor sit amet consectetur adipisicing elit. Mollitia
            porro, sunt voluptatem earum recusandae possimus ab itaque iusto
            ipsam inventore, odit saepe, voluptatibus natus tempora rerum
            aliquam? Tempora, quo saepe?
          </p>
          <p>
            Lorem ipsum dolor, sit amet consectetur adipisicing elit. Rerum iste
            dolor vitae ipsam accusantium adipisci impedit nihil sint molestiae
            dicta earum, maxime recusandae similique ea perspiciatis fugiat.
            Vitae, voluptate hic!
          </p>
        </div>

        {/* Sidebar: Footer (Fixed) */}
        <div className="h-20 bg-sky-700 flex items-center justify-evenly shadow-inner">
          {/* Icon 1 */}
          <button className="w-12 h-12 hover:bg-sky-600 rounded-full transition flex items-center justify-center">
             <img src="./favicon.ico" alt="icon" className="w-6 h-6 object-cover" />
          </button>
          
          {/* Icon 2 */}
          <button className="w-12 h-12 hover:bg-sky-600 rounded-full transition flex items-center justify-center">
             <img src="./favicon.ico" alt="icon" className="w-6 h-6 object-cover" />
          </button>
          
          {/* Icon 3 */}
          <button className="w-12 h-12 hover:bg-sky-600 rounded-full transition flex items-center justify-center">
             <img src="./favicon.ico" alt="icon" className="w-6 h-6 object-cover" />
          </button>
          
          {/* Icon 4 */}
          <button className="w-12 h-12 hover:bg-sky-600 rounded-full transition flex items-center justify-center">
             <img src="./favicon.ico" alt="icon" className="w-6 h-6 object-cover" />
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 bg-sky-50 flex items-center justify-center text-sky-800 font-bold text-2xl">
        Home Content
      </div>
      
    </div>
  );
}