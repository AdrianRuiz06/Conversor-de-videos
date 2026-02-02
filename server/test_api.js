async function testApi() {
    console.log('Testing /api/info...');
    try {
        const response = await fetch('http://localhost:3000/api/info', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: 'https://www.youtube.com/watch?v=jNQXAC9IVRw' })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        console.log('✅ /api/info Success:', data.title);

        if (!data.id || !data.title) {
            throw new Error('Invalid metadata structure');
        }

    } catch (error) {
        console.error('❌ /api/info Failed:', error);
        process.exit(1);
    }
}

testApi();
