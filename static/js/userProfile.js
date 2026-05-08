const saveButton = document.getElementById('save-btn');
const userId = window.location.pathname.split('/').pop();

saveButton.addEventListener('click', async () => {
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm-password').value;
    const privacy = document.getElementById('privacy').checked;

    if (!username || !password || !confirmPassword) {
        await alertPopup('Please fill in all fields.');
        return;
    }

    if (password !== confirmPassword) {
        await alertPopup('Passwords do not match.');
        return;
    }

    if (!(await confirmPopup('Save changes?'))) return;

    try {
        const res = await fetch(`/users/${userId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, privacy })
        });

        if (!res.ok) throw new Error(res.status);
        await alertPopup('Profile updated successfully.');
    } catch (err) {
        console.error(err);
        await alertPopup('Failed to save profile changes.');
    }
});