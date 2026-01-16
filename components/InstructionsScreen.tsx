import React from 'react';
import Button from './Button';
import { GamePage } from '../types';
import { QUESTION_TIME_LIMIT, TOTAL_QUESTIONS_PER_LEVEL, SCORE_PER_QUESTION } from '../constants';

interface InstructionsScreenProps {
  onPageChange: (page: GamePage) => void;
}

const InstructionsScreen: React.FC<InstructionsScreenProps> = ({ onPageChange }) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-green-100 to-blue-100 p-4">
      <div className="bg-white p-8 md:p-10 rounded-2xl shadow-xl border-4 border-green-400 max-w-2xl w-full text-center">
        <h1 className="text-4xl md:text-5xl font-extrabold text-green-700 mb-6">
          Hướng dẫn cách chơi
        </h1>
        <div className="text-left text-lg md:text-xl text-gray-700 space-y-4 mb-8">
          <p>Chào mừng bạn đến với trò chơi "Bé học Cửu chương"! Đây là cách chơi:</p>
          <ul className="list-disc list-inside space-y-2 pl-4">
            <li>Bạn sẽ lần lượt chinh phục {TOTAL_QUESTIONS_PER_LEVEL} câu hỏi trắc nghiệm về bảng nhân và bảng chia trong mỗi cấp độ.</li>
            <li>Mỗi câu hỏi sẽ có 4 đáp án (A, B, C, D). Hãy đọc kỹ và chọn đáp án đúng nhất nhé!</li>
            <li>Bạn có {QUESTION_TIME_LIMIT} giây để trả lời mỗi câu. Nhanh tay lên nào!</li>
            <li>Trả lời đúng, bạn sẽ nhận được <span className="font-bold text-blue-600">{SCORE_PER_QUESTION} điểm</span> và chuyển sang câu tiếp theo.</li>
            <li>Trả lời sai hoặc hết thời gian, bạn sẽ nhận được lời động viên và tiếp tục câu hỏi mới.</li>
            <li>Hoàn thành một cấp độ, bạn sẽ mở khóa cấp độ tiếp theo và nhận được danh hiệu vinh dự!</li>
            <li>Hãy cố gắng đạt điểm cao nhất để ghi tên mình vào bảng xếp hạng Roboki nhé!</li>
          </ul>
          <p className="mt-6 text-center text-xl font-semibold text-blue-600">
            Chúc bạn chơi game vui vẻ và học thật giỏi! ✨
          </p>
        </div>
        <Button onClick={() => onPageChange('start')} variant="primary" size="lg">
          Quay về Trang chủ 🏠
        </Button>
      </div>
    </div>
  );
};

export default InstructionsScreen;
