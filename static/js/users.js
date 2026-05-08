const deleteButtons = Array.from(document.getElementsByClassName('rmv-btn'));

deleteButtons.forEach((button) => {
    button.addEventListener('click', async () => {
        const userId = button.getAttribute('data-id');
        const confirmed = await confirmPopup('Delete this user?');
        if (!confirmed) return;

        try {
            const res = await fetch(`/users/${userId}`, {
                method: 'DELETE'
            });
            if (!res.ok) throw new Error(res.status);

            const row = button.closest('li');
            if (row) row.remove();
            await alertPopup('User successfully deleted.');
        } catch (err) {
            console.error(err);
            await alertPopup('Failed to delete user.');
        }
    });
});