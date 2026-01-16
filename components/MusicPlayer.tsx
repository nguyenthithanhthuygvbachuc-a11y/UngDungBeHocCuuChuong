import React, { useState, useEffect, useRef } from 'react';
import { SOUND_BACKGROUND_MUSIC } from '../constants';

const MusicPlayer: React.FC = () => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(true); // Set to true initially to attempt autoplay
  const [volume, setVolume] = useState<number>(0.3); // Default volume

  useEffect(() => {
    audioRef.current = new Audio(SOUND_BACKGROUND_MUSIC);
    audioRef.current.loop = true;
    audioRef.current.volume = volume;

    const playAudio = async () => {
      if (audioRef.current && isPlaying) {
        try {
          await audioRef.current.play();
        } catch (error) {
          console.log('Autoplay prevented. User interaction needed.', error);
          // Set isPlaying to false to indicate it's not playing
          // The user will then see the play button and can click it.
          setIsPlaying(false);
        }
      } else if (audioRef.current && !isPlaying) {
        audioRef.current.pause();
      }
    };

    playAudio();

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.remove();
      }
    };
  }, [isPlaying, volume]);

  const togglePlayPause = () => {
    setIsPlaying((prev) => !prev);
  };

  const handleVolumeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseFloat(event.target.value);
    setVolume(newVolume);
    if (audioRef.current) {
      audioRef.current.volume = newVolume;
    }
  };

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center bg-blue-600/80 p-2 rounded-full shadow-lg">
      <button
        onClick={togglePlayPause}
        className="text-white text-2xl p-2 rounded-full hover:bg-blue-700 transition-colors"
        aria-label={isPlaying ? 'Pause music' : 'Play music'}
      >
        {isPlaying ? '⏸️' : '🎵'}
      </button>
      {isPlaying && (
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volume}
          onChange={handleVolumeChange}
          className="ml-2 w-20 md:w-28 accent-yellow-300"
          aria-label="Volume control"
        />
      )}
    </div>
  );
};

export default MusicPlayer;