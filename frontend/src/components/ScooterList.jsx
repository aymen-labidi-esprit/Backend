import React, { useEffect, useState } from 'react';
import api from '../api';

const ScooterList = ({ userId }) => {
    const [scooters, setScooters] = useState([]);
    const [myRentals, setMyRentals] = useState([]);

    const fetchScooters = async () => {
        try {
            const res = await api.get('/scooter');
            setScooters(res.data);
        } catch (err) {
            console.error(err);
        }
    };

    const fetchMyRentals = async () => {
        if (!userId) return;
        try {
            const res = await api.get(`/rental/user/${userId}`);
            const active = res.data.filter(r => !r.endTime);
            setMyRentals(active);
        } catch (err) {
            console.error(err);
        }
    };

    useEffect(() => {
        fetchScooters();
        fetchMyRentals();
        const interval = setInterval(fetchScooters, 5000);
        return () => clearInterval(interval);
    }, [userId]);

    const handleRent = async (scooterId) => {
        if (!userId) return alert('Please enter User ID first');
        try {
            await api.post('/rental/rent', { userId, scooterId });
            fetchScooters();
            fetchMyRentals();
        } catch (err) {
            alert(err.response?.data?.message || 'Error renting');
        }
    };

    const handleReturn = async (rentalId) => {
        try {
            await api.post(`/rental/return/${rentalId}`);
            fetchScooters();
            fetchMyRentals();
        } catch (err) {
            alert(err.response?.data?.message || 'Error returning');
        }
    };

    return (
        <div className="space-y-8">
            <section>
                <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center">
                    <span className="bg-green-100 text-green-600 p-2 rounded-full mr-2">🛴</span>
                    Available Scooters
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {scooters.map(scooter => (
                        <div key={scooter._id} className="bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow p-5 border border-gray-100">
                            <div className="flex justify-between items-start mb-4">
                                <div>
                                    <h3 className="font-bold text-lg text-gray-900">{scooter.serialNumber}</h3>
                                    <span className={`inline-block px-2 py-1 text-xs rounded-full mt-1 ${scooter.status === 'available' ? 'bg-green-100 text-green-700' :
                                            scooter.status === 'rented' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'
                                        }`}>
                                        {scooter.status.toUpperCase()}
                                    </span>
                                </div>
                                <div className="text-right">
                                    <div className="text-sm text-gray-500">Battery</div>
                                    <div className={`font-medium ${scooter.batteryLevel < 20 ? 'text-red-500' : 'text-green-500'}`}>
                                        {scooter.batteryLevel}%
                                    </div>
                                </div>
                            </div>

                            {scooter.status === 'available' ? (
                                <button
                                    onClick={() => handleRent(scooter._id)}
                                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors"
                                >
                                    Rent Now
                                </button>
                            ) : (
                                <button disabled className="w-full bg-gray-100 text-gray-400 font-medium py-2 px-4 rounded-lg cursor-not-allowed">
                                    Unavailable
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            </section>

            {myRentals.length > 0 && (
                <section className="bg-blue-50 rounded-xl p-6 border border-blue-100">
                    <h2 className="text-xl font-semibold text-blue-900 mb-4">My Active Rentals</h2>
                    <div className="space-y-3">
                        {myRentals.map(rental => (
                            <div key={rental._id} className="bg-white p-4 rounded-lg shadow-sm flex justify-between items-center">
                                <div>
                                    <div className="font-medium text-gray-900">{rental.scooter?.serialNumber}</div>
                                    <div className="text-sm text-gray-500">Started: {new Date(rental.startTime).toLocaleTimeString()}</div>
                                </div>
                                <button
                                    onClick={() => handleReturn(rental._id)}
                                    className="bg-red-50 hover:bg-red-100 text-red-600 font-medium py-2 px-4 rounded-lg transition-colors"
                                >
                                    Return
                                </button>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </div>
    );
};

export default ScooterList;
