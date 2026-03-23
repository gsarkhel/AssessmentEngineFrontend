import Link from "next/link";

export default function headerListOfUsedgrp({ label, listobject = [], redirectionUrl, direction = "flex-col", noIDaddded = false }) {
  // Normalize listobject so that we always work with an array.
  // Server response might return an object instead of array which would break `.map()`.
  const items = Array.isArray(listobject) ? listobject : Object.values(listobject || {});

  console.log("headerListOfUsedgrp listobject ->", listobject);

  return (
    <div className={`flex ${direction} border border-blue-200 p-4 rounded-md`} style={{ backgroundColor: "#e3f4ff" }}>
      <p className="font-semibold">{label}</p>
      <div className="flex flex-wrap gap-2 mt-2" >
        {items.map((item) => (
          <div key={item.id ?? item.slug}>
            
          <Link
            target="_blank"
            href={redirectionUrl + (noIDaddded ? "" : "/" + item.id) + "/" + item.slug}
            className="bg-white shadow px-3 py-1 rounded text-sm font-medium"
          >
            {item.id}
            
          </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
