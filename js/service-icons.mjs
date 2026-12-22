const paths={
  user:'M20 21v-2a5 5 0 00-5-5H9a5 5 0 00-5 5v2M16 7a4 4 0 11-8 0 4 4 0 018 0',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 018 0v3m-4 4v3',
  eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 11-6 0 3 3 0 016 0',
  exit:'M9 3H4v18h5m0-9h12m-5-5 5 5-5 5',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  home:'M3 12 12 3l9 9m-16-1v10h5v-6h4v6h5V11',
  check:'M5 12l4 4 10-10',
  add:'M5 12h14M12 5v14',
  remove:'M5 12h14',
  receipt:'M5 3h14v18l-3.5-2L12 21l-3.5-2L5 21zM9 8h6m-6 4h6',
  list:'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6m-6 4h4',
  settings:'M3 7h5m4 0h9M3 17h9m4 0h5M12 7a2 2 0 11-4 0 2 2 0 014 0m4 10a2 2 0 11-4 0 2 2 0 014 0',
  reset:'M3 4v6h6M4 10a8.5 8.5 0 118 11 9 9 0 01-8-5',
  info:'M22 12a10 10 0 11-20 0 10 10 0 0120 0M12 16v-5m0-4v.5',
  search:'M17 10a7 7 0 11-14 0 7 7 0 0114 0m-2 5 6 6',
  up:'M6 15l6-6 6 6',
  next:'M9 6l6 6-6 6',
  back:'M20 12H4m6-6-6 6 6 6',
  pin:'M12 22S4 14 4 10a8 8 0 1116 0c0 4-8 12-8 12zm3-12a3 3 0 11-6 0 3 3 0 016 0',
  calendar:'M3 6h18v15H3zM3 10h18M7 3v5m10-5v5',
  clock:'M22 12a10 10 0 11-20 0 10 10 0 0120 0M12 6v6l4 2',
  close:'M5 5l14 14M5 19 19 5',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z'
};
export const icon=key=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;

export const serviceTitle=`<h1 id="service-title">Servicios<br> <span class="service-brand">Para Tu Hogar.<svg aria-hidden="true" viewBox="0 0 310 20" preserveAspectRatio="none"><path d="M3 16C82 1 215 -4 308 7Q311 8 308 10C212 6 110 9 4 20Q0 20 3 16Z"/></svg></span></h1>`;
