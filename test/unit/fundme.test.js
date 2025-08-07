const { ethers, deployments, getNamedAccounts } = require("hardhat")
const { assert, expect } = require("chai")
const helpers = require("@nomicfoundation/hardhat-network-helpers")
const { developmentChains } = require("../../helper-hardhat-config")

//三元操作
!developmentChains.includes(network.name)
?describe.skip
: describe("test fundme contract", async function(){

    let fundMe
    let firstAccount
    let secondAccount
    let fundMeSecondAccount
    let mockV3Aggregator

    //beforeEach关键字：在每个it运行之前都会执行一次
    beforeEach(
        async function() {

            // 完全重置测试环境
            await helpers.mine(100) // 挖新区块强制状态重置

            // 清除所有部署
            await deployments.fixture(["all"], {
                fallbackToGlobal: true,
                resetMemory: true
            })

            firstAccount = (await getNamedAccounts()).firstAccount
            secondAccount = (await getNamedAccounts()).secondAccount
            const fundMeDeployment = await deployments.get("FundMe")
            mockV3Aggregator = await deployments.get("MockV3Aggregator")
            fundMe = await ethers.getContractAt("FundMe", fundMeDeployment.address)
            fundMeSecondAccount = await ethers.getContract("FundMe", secondAccount)
        }
    )

    afterEach(
        async function() {
            // 清除所有状态
            await network.provider.send("hardhat_reset");
        }
    )

    it("test if the owner is msg.sender", async function(){
        await fundMe.waitForDeployment()
        assert.equal((await fundMe.owner()), firstAccount)
    })

    it("test if the datafeed is assigned correctly", async function(){
    await fundMe.waitForDeployment()
    assert.equal((await fundMe.dataFeed()), mockV3Aggregator.address)
    })

    // fund, getFund, reFund

    //unit test for fund
    // window open, value greater than minimum value, record funder's balance
    it("window closed, value greater than minimum, fund failed",
        async function() {

            //make sure the window is closed
            await helpers.time.increase(200)
            await helpers.mine()

            //value greater than minimum value
            //expect关键字：预期，预期结果会是怎么样的
            expect(fundMe.fund({value: ethers.parseEther("0.1")}))
                .to.be.revertedWith("window is closed")
        }
    )

    it("window open, value is less than minimum, fund failed", 
        async function () {
            expect(fundMe.fund({value: ethers.parseEther("0.01")}))
                .to.be.revertedWith("Send more ETH")
        }
    )

    it("window open, value greater than minimum, fund success", 
        async function() {
            const fundMeAddress = await fundMe.getAddress();
            const initialContractBalance = await ethers.provider.getBalance(fundMeAddress);
            
            const initialAmount = await fundMe.fundersToAmount(firstAccount);
            expect(initialAmount).to.equal(0);
            
            const fundAmount = ethers.parseEther("0.1");
            await fundMe.fund({value: fundAmount});
            
            const balance = await fundMe.fundersToAmount(firstAccount);
            
            // 考虑初始合约余额的影响
            const expectedBalance = fundAmount;
            expect(balance).to.equal(expectedBalance);
        }
    )

    // unit test for getFund
    // only owner, window close, taget reached
    it("not owner, window closed, target reached, getFund failed",
        async function () {
            //make sure the target is reached
            await fundMe.fund({value: ethers.parseEther("1")})

            //make sure the window is closed
            await helpers.time.increase(200)
            await helpers.mine()
            
            await expect(fundMeSecondAccount.getFund())
                .to.be.revertedWith("this function can only be called by owner")
        }
    )

    it("window open, target reached, getFund failed",
        async function () {
            await fundMe.fund({value: ethers.parseEther("1")})
            await expect(fundMe.getFund())
                .to.be.revertedWith("window is not closed")
        
    })

    it("window closed, target not reached, getFund failed",
        async function () {
            await fundMe.fund({value: ethers.parseEther("0.1")})

            //make sure the window is closed
            await helpers.time.increase(200)
            await helpers.mine() 

            await expect(fundMe.getFund())
                .to.be.revertedWith("Target is not reached")
        }
    )

    it("window closed, target reached, getFund success", 
        async function() {
            await fundMe.fund({value: ethers.parseEther("1")})
            // make sure the window is closed
            await helpers.time.increase(200)
            await helpers.mine()

            await expect(fundMe.getFund())
                .to.emit(fundMe, "FundWithdrawByOwner")
                .withArgs(ethers.parseEther("1"))
        }
    )

    //refund
    //window closed, target not reached, funder has balance

    it("window opend, target not reached, funder has balance",
        async function () {
            await fundMe.fund({value: ethers.parseEther("0.1")})
            await expect (fundMe.refund())
                .to.be.revertedWith("window is not closed")
        }
    )

    it("window clloed, target reached, funder has balance",
        async function () {
            await fundMe.fund({value: ethers.parseEther("1")})
            // make sure the window is closed
            await helpers.time.increase(200)
            await helpers.mine()             
            await expect (fundMe.refund())
                .to.be.revertedWith("Target is reached")
        }
    )

    it("window closed, target reached, funder does not have balance",
        async function () {
            await fundMe.fund({value: ethers.parseEther("0.1")})
            // make sure the window is closed
            await helpers.time.increase(200)
            await helpers.mine()             
            await expect (fundMeSecondAccount.refund())
                .to.be.revertedWith("There is no found for you")
        }
    )

    it("window closed, target not reached, funder has balance",
        async function () {
            await fundMe.fund({value: ethers.parseEther("0.1")})
            // make sure the window is closed
            await helpers.time.increase(200)
            await helpers.mine()             
            await expect (fundMe.refund())
                .to.emit(fundMe, "RefundByFunder")
                .withArgs(firstAccount, ethers.parseEther("0.1"))
        }
    )

})