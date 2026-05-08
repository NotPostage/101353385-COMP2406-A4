const overlay = document.getElementById("confirm-overlay");
const message = document.getElementById("confirm-message");
const yesBtn = document.getElementById("confirm-yes");
const noBtn = document.getElementById("confirm-no");

function confirmPopup(msg) {
    // return(confirm(msg));
    //modeled after confirm
    return new Promise(resolve => {
        

        message.textContent = msg;
        overlay.classList.remove("hidden");

        

        yesBtn.onclick = () => {
            cleanPopup();
            resolve(true);
        };

        noBtn.onclick = () => {
            cleanPopup();
            resolve(false);
        };
    });
}

function alertPopup(msg) {
    return new Promise(resolve => {
        message.textContent = msg;
        noBtn.classList.add("hidden");
        yesBtn.textContent = "OK";
        overlay.classList.remove("hidden");

        yesBtn.onclick = () => {
            noBtn.classList.remove("hidden");
            yesBtn.textContent = "Yes";
            cleanPopup();
            resolve();
        };
    });
}

function cleanPopup() {
        overlay.classList.add("hidden");
        yesBtn.onclick = null;
        noBtn.onclick = null;
};