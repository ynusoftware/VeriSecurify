const result = document.getElementById("result");
document.querySelectorAll("button[data-action]").forEach(button => button.addEventListener("click", async () => {
  button.disabled = true; const original = button.textContent; button.textContent = "Recording…";
  try {
    const response = await fetch("/demo/event", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({action:button.dataset.action}) });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || "Demo request failed");
    result.textContent = JSON.stringify({status:"recorded",event:data.event}, null, 2);
  } catch (error) { result.textContent = `Error: ${error.message}`; }
  finally { button.disabled = false; button.textContent = original; }
}));