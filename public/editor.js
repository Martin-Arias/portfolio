const $ = (s) => document.querySelector(s),
  editor = $("#editor"),
  f = editor.elements,
  msg = $("#message");
let rev = 0,
  dirty = false,
  busy = false;
async function api(action, data = {}) {
  const res = await fetch("/admin/api", {
    method: "POST",
    redirect: "manual",
    headers: {
      "X-Editor": "1",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ...data, action }),
  });
  if (res.type === "opaqueredirect" || res.status === 403 || res.status === 401)
    throw Error("Sesión vencida. Copiá los cambios antes de recargar.");
  if (!res.ok)
    throw Error(
      res.status >= 500
        ? "No se pudo conectar. Intentá de nuevo."
        : await res.text(),
    );
  return res.json();
}
async function run(fn) {
  if (busy) return;
  busy = true;
  msg.textContent = "Procesando…";
  editor.inert = true;
  try {
    await fn();
    if (msg.textContent === "Procesando…") msg.textContent = "";
  } catch (e) {
    msg.textContent = e.message;
  } finally {
    busy = false;
    editor.inert = false;
  }
}
function view(on) {
  $("#read").hidden = !on;
  editor.hidden = on;
  $("#preview").textContent = on ? "Editar" : "Vista previa";
}
function leave() {
  return !dirty || confirm("¿Descartar los cambios sin guardar?");
}
function openPost(slug = "") {
  if (!leave()) return;
  run(async () => {
    const post = slug ? await api("read", { slug }) : null;
    editor.reset();
    rev = post?.rev || 0;
    f.slug.value = slug;
    f.slug.readOnly = !!rev;
    if (post)
      for (const [k, v] of Object.entries(JSON.parse(post.draft)))
        f[k].value = v;
    $("#hide").hidden = !post?.published;
    dirty = false;
    view(false);
  });
}
async function list() {
  const rows = await api("list");
  $("#list").replaceChildren();
  for (const p of rows) {
    const b = document.createElement("button"),
      s = document.createElement("small");
    b.textContent = p.title;
    s.textContent = !p.published
      ? "Borrador"
      : p.synced
        ? "Publicado"
        : "Publicado · cambios pendientes";
    b.append(s);
    b.onclick = () => openPost(p.slug);
    $("#list").append(b);
  }
}
run(async () => {
  await list();
  $("main").hidden = $("#exit").hidden = false;
});
$("#exit").onclick = () => {
  if (leave()) {
    dirty = false;
    location.replace("/cdn-cgi/access/logout");
  }
};
$("#add").onclick = () => openPost();
editor.oninput = (e) => {
  dirty = true;
  if (!rev && e.target === f.title && !f.slug.dataset.manual)
    f.slug.value = f.title.value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 100)
      .replace(/^-|-$/g, "");
  if (e.target === f.slug) f.slug.dataset.manual = "1";
};
editor.onreset = () => delete f.slug.dataset.manual;
window.onbeforeunload = (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
};
$("#preview").onclick = () =>
  run(async () => {
    if (editor.hidden) return view(false);
    $("#read h2").textContent = f.title.value;
    $("#read p").textContent = f.summary.value;
    $("#read .prose").innerHTML = await api("preview", {
      body: f.body.value,
    });
    view(true);
  });
for (const action of ["save", "publish", "hide"])
  $("#" + action).onclick = () =>
    run(async () => {
      if (!editor.checkValidity()) {
        view(false);
        editor.reportValidity();
        msg.textContent = "Revisá título y URL";
        return;
      }
      if (
        action !== "save" &&
        !confirm(
          action === "publish"
            ? "¿Publicar ahora?"
            : "¿Retirar la versión pública y conservar el borrador?",
        )
      )
        return;
      const result = await api(action, {
        ...Object.fromEntries(new FormData(editor)),
        rev,
      });
      rev = result.rev;
      dirty = false;
      f.slug.readOnly = true;
      if (action !== "save") $("#hide").hidden = action === "hide";
      msg.textContent = {
        save: "Borrador guardado",
        publish: "Publicado en /blog/" + f.slug.value + "/",
        hide: "Retirado del blog",
      }[action];
      await list();
    });
