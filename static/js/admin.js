const addBtn = document.getElementById('add-btn');
const name1 = document.getElementById('service-name');
const minOrder = document.getElementById('min-order');
const fee = document.getElementById('service-fee');
const rmvBtns = Array.from(document.getElementsByClassName('rmv-btn'));

console.log(rmvBtns);

rmvBtns.forEach(element => {
    element.addEventListener('click', async (click) => {
        const confirmed = await confirmPopup("Are you sure you want to remove this service?");
        if (!confirmed) return;

        fetch(`/services/${click.target.getAttribute('data-id')}`, { method: "DELETE" })
        .then((res) => {
            if (!res.ok) throw new Error(res.status);
            window.location.reload();
        })
        .catch((err) => {
            alertPopup(`Delete failed: ${err.message}`);
        });
    });
});

addBtn.addEventListener("click", handleSubmit);

async function handleSubmit() {
    let errMsg = "You have the following errors:\n";
    let flag = false;

    if (!name1.value)     { errMsg += "- You need to add a name\n";      flag = true; }
    if (!minOrder.value)  { errMsg += "- You need to add a min order\n"; flag = true; }
    if (!fee.value)       { errMsg += "- You need to add a service fee\n"; flag = true; }

    if (flag) {
        await alertPopup(errMsg);
        return;
    }

    const confirmed = await confirmPopup("Are you sure you want to add this service?");
    if (!confirmed) return;

    fetch('/services', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
            name: name1.value,
            minOrder: Number(minOrder.value),
            serviceFee: Number(fee.value)
        })
    })
    .then(res => {
        if (!res.ok) throw new Error(res.status);
        // clear the form fields on success
        name1.value = '';
        minOrder.value = '';
        fee.value = '';
        return alertPopup('Service added successfully!');
        
    })
    .then(ok =>{
        window.location.reload();
    })
    .catch(err => alertPopup(`Add failed: ${err.message}`));
}