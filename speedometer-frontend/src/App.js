import React, { useState, useEffect } from 'react';
import ReactSpeedometer from 'react-d3-speedometer';
import io from 'socket.io-client';
import './App.css';

const App = () => {
    const [speed, setSpeed] = useState(0);
    const [isRunning, setIsRunning] = useState(false);

    useEffect(() => {
        const socket = io('http://localhost:5000', {
            transports: ['websocket', 'polling'],
        });

        socket.on('speedUpdate', (data) => {
            setSpeed(data.speed);
        });

        return () => {
            socket.disconnect();
        };
    }, []);

    const startGenerator = async () => {
        await fetch('http://localhost:5000/start-generator', { method: 'POST' });
        setIsRunning(true);
    };

    const stopGenerator = async () => {
        await fetch('http://localhost:5000/stop-generator', { method: 'POST' });
        setIsRunning(false);
    };

    return (
        <div className="app-container">
            <header className="app-header">
                <h1 className="app-title"> Real-Time Speedometer</h1>
            </header>

            <main className="speedometer-container">
                <ReactSpeedometer
                    value={speed}
                    minValue={0}
                    maxValue={200}
                    needleColor="black"
                    startColor="#4caf50"
                    segments={12}
                    endColor="#f44336"
                    ringWidth={30}
                    height={400}
                    width={600}
                    currentValueText={`🚗 Speed: ${speed.toFixed(2)} km/h`}
                />

                <div className="button-container">
                    <button
                        className={`control-button start ${isRunning ? 'disabled' : ''}`}
                        onClick={startGenerator}
                        disabled={isRunning}
                    >
                        🚀 Start
                    </button>
                    <button
                        className={`control-button stop ${!isRunning ? 'disabled' : ''}`}
                        onClick={stopGenerator}
                        disabled={!isRunning}
                    >
                        🛑 Stop
                    </button>
                </div>

                <p className="footer-text">
                    Monitor your speed in real-time!
                </p>
            </main>
        </div>
    );
};

export default App;
